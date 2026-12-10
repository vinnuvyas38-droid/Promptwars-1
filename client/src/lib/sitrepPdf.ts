import { jsPDF } from 'jspdf';
import type { SitrepReport } from '../types';

export function generateSitrepPdf(report: SitrepReport): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  const addLine = (text: string, size = 10, bold = false, color: [number, number, number] = [30, 41, 59]) => {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(text, 500);
    doc.text(wrapped, 48, y);
    y += wrapped.length * (size + 4) + 4;
  };

  // Header Banner
  doc.setFillColor(6, 11, 22);
  doc.rect(0, 0, 595, 84, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(34, 211, 238);
  doc.text('RELIEFGRID SITUATION REPORT (SITREP)', 48, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(`Region: ${report.region}   |   Generated: ${new Date(report.generatedAt).toLocaleString()}`, 48, 60);

  y = 108;

  addLine('1. EXECUTIVE OPERATIONAL SUMMARY', 12, true, [8, 145, 178]);
  addLine(
    `Active Suppliers: ${report.summary.activeSuppliers}  |  Relief Centers: ${report.summary.reliefCenters}  |  People Covered: ${report.summary.totalPeopleServed.toLocaleString()}`,
    10
  );
  addLine(
    `Fleet: ${report.summary.totalVehicles} total (${report.summary.enrouteVehicles} en route, ${report.summary.blockedVehicles} blocked)  |  Active Orders: ${report.summary.activeOrders}  |  Delivered: ${report.summary.deliveredOrders}`,
    10
  );
  addLine(`Active Disaster Zones: ${report.summary.activeDisasterZones}`, 10);

  y += 6;
  addLine('2. ACTIVE DISASTER & HAZARD ZONES', 12, true, [225, 29, 72]);
  if (report.zones.length === 0) {
    addLine('No active disaster zones.', 10);
  } else {
    report.zones.forEach((z, idx) => {
      addLine(`${idx + 1}. ${z.name} [${z.type.toUpperCase()} · Severity ${z.severity}/5] — ${z.description}`, 9.5);
    });
  }

  y += 6;
  addLine('3. PREDICTIVE DEPLETION ALERTS', 12, true, [217, 119, 6]);
  if (report.predictiveAlerts.length === 0) {
    addLine('No near-term supply depletion alerts.', 10);
  } else {
    report.predictiveAlerts.forEach((p, idx) => {
      addLine(`${idx + 1}. [${p.severity.toUpperCase()}] ${p.forecastMessage}`, 9.5);
    });
  }

  y += 6;
  addLine('4. RECENT DISPATCH ORDERS', 12, true, [8, 145, 178]);
  report.recentOrders.forEach((o) => {
    addLine(
      `• ${o.orderNumber}  |  Status: ${o.status.toUpperCase()}  |  Priority: ${o.priority.toUpperCase()}  |  Risk: ${o.riskScore}/100  |  ETA: ${o.etaMin}m`,
      9.5
    );
  });

  y += 6;
  addLine('5. RECENT AI AGENT REASONING', 12, true, [124, 58, 237]);
  report.recentAgentDecisions.forEach((d) => {
    addLine(`• [${d.agent}] ${d.action}: ${d.reasoning}`, 9);
  });

  doc.save(`ReliefGrid-SITREP-${new Date().toISOString().slice(0, 10)}.pdf`);
}

