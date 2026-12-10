import { Alert, DisasterZone, ReliefCenter } from '../models';
import { getGlobalSettings } from '../models/Setting';
import { emitEvent } from '../realtime/socket';
import { fetchWeatherForPoint } from '../services/weatherService';
import { createCirclePolygon } from '../utils/geo';
import { AgentContext, AgentResult, IAgent, recordAgentDecision, setAgentRunning } from './types';

export interface WeatherMonitorOutput {
  checkedCenters: number;
  zonesCreated: number;
  maxRainfallMm: number;
  maxWindKmh: number;
}

/**
 * Polls Open-Meteo for relief center sectors and activates GeoJSON DisasterZones when thresholds are exceeded.
 */
export class WeatherMonitorAgent implements IAgent<AgentContext, WeatherMonitorOutput> {
  readonly name = 'WeatherMonitorAgent';

  async run(context: AgentContext): Promise<AgentResult<WeatherMonitorOutput>> {
    const start = Date.now();
    setAgentRunning(this.name);

    const [centers, settings] = await Promise.all([
      ReliefCenter.find().limit(10),
      getGlobalSettings(),
    ]);

    let maxRainfallMm = 0;
    let maxWindKmh = 0;
    let zonesCreated = 0;
    const hazardsDetected: string[] = [];

    // Sample centers in parallel (cached in weatherService for 3 min)
    const samples = await Promise.all(
      centers.map(async (center) => {
        const [lng, lat] = center.location.coordinates;
        const weather = await fetchWeatherForPoint(lat, lng);
        return { center, weather };
      })
    );

    for (const { center, weather } of samples) {
      const rain = Math.max(weather.precipitationMm, weather.rainMm);
      maxRainfallMm = Math.max(maxRainfallMm, rain);
      maxWindKmh = Math.max(maxWindKmh, weather.windSpeedKmh);

      const severeRain = rain >= settings.rainfallThresholdMm;
      const severeWind = weather.windSpeedKmh >= settings.windThresholdKmh;

      if (severeRain || severeWind) {
        const zoneName = `Weather Alert: ${center.district} (${center.name.split(' ')[0]})`;
        const existing = await DisasterZone.findOne({ name: zoneName, active: true });
        if (!existing) {
          const [lng, lat] = center.location.coordinates;
          const severity = rain >= settings.rainfallThresholdMm * 1.4 || weather.windSpeedKmh >= 85 ? 5 : 4;
          const zone = await DisasterZone.create({
            name: zoneName,
            type: severeRain ? 'flood' : 'storm',
            polygon: { type: 'Polygon', coordinates: createCirclePolygon(lng, lat, 1.5) },
            severity,
            source: 'weather',
            rainfallMm: rain,
            windKmh: weather.windSpeedKmh,
            active: true,
            expiresAt: new Date(Date.now() + 4 * 3600 * 1000),
            description: `Open-Meteo detected ${rain}mm rain and ${weather.windSpeedKmh} km/h wind near ${center.name}.`,
          });
          zonesCreated++;
          hazardsDetected.push(zoneName);
          emitEvent('zone:updated', zone);

          const alert = await Alert.create({
            type: 'disaster_zone',
            severity: severity >= 4 ? 'critical' : 'high',
            message: `${zoneName}: ${rain}mm precip, ${weather.windSpeedKmh} km/h wind.`,
            relatedId: String(zone._id),
          });
          emitEvent('alert:new', alert);
        }
      }
    }

    context.shared.weatherSummary = {
      checkedCenters: centers.length,
      maxRainfallMm,
      maxWindKmh,
      zonesCreated,
    };

    const reasoning =
      zonesCreated > 0
        ? `Polled Open-Meteo across ${centers.length} relief sectors. Thresholds exceeded (Rain >= ${settings.rainfallThresholdMm}mm or Wind >= ${settings.windThresholdKmh}km/h) — activated ${zonesCreated} zone(s): ${hazardsDetected.join(', ')}.`
        : `Polled Open-Meteo across ${centers.length} relief sectors (peak rain ${maxRainfallMm.toFixed(1)}mm, peak wind ${maxWindKmh.toFixed(1)}km/h). Conditions remain within safe thresholds below ${settings.rainfallThresholdMm}mm / ${settings.windThresholdKmh}km/h.`;

    return recordAgentDecision({
      agent: this.name,
      action: zonesCreated > 0 ? 'ACTIVATE_WEATHER_ZONE' : 'POLL_WEATHER_OK',
      success: true,
      confidence: 0.94,
      reasoning,
      inputSummary: `${centers.length} relief center coordinates (trigger: ${context.trigger})`,
      outputSummary: `Checked ${centers.length} sectors; created ${zonesCreated} new disaster zones`,
      durationMs: Date.now() - start,
      data: {
        checkedCenters: centers.length,
        zonesCreated,
        maxRainfallMm,
        maxWindKmh,
      },
    });
  }
}

export const weatherMonitorAgent = new WeatherMonitorAgent();

