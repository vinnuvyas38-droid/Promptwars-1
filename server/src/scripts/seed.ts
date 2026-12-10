import { connectDB, disconnectDB, getDbMode } from '../config/db';
import {
  AgentLog,
  Alert,
  DisasterZone,
  Order,
  ReliefCenter,
  Supplier,
  User,
  Vehicle,
} from '../models';
import { createCirclePolygon } from '../utils/geo';
import { hashPassword } from '../utils/jwt';
import { logger } from '../utils/logger';

export async function seedDatabase(): Promise<{
  suppliers: number;
  vehicles: number;
  centers: number;
  zones: number;
  orders: number;
}> {
  await Promise.all([
    Supplier.deleteMany({}),
    Vehicle.deleteMany({}),
    ReliefCenter.deleteMany({}),
    DisasterZone.deleteMany({}),
    Order.deleteMany({}),
    AgentLog.deleteMany({}),
    Alert.deleteMany({}),
    User.deleteMany({}),
  ]);

  const [adminHash, dispatchHash, driverHash] = await Promise.all([
    hashPassword('admin123'),
    hashPassword('dispatch123'),
    hashPassword('driver123'),
  ]);

  await User.insertMany([
    {
      name: 'Cmdr. Ananya Rao',
      email: 'admin@reliefgrid.org',
      passwordHash: adminHash,
      role: 'admin',
    },
    {
      name: 'Vikram Menon',
      email: 'dispatch@reliefgrid.org',
      passwordHash: dispatchHash,
      role: 'dispatcher',
    },
    {
      name: 'Manjunath K.',
      email: 'driver@reliefgrid.org',
      passwordHash: driverHash,
      role: 'driver',
      vehicleCode: 'RG-TRK-01',
    },
  ]);

  const inTwoDays = new Date(Date.now() + 48 * 3600 * 1000);
  const inSixHours = new Date(Date.now() + 6 * 3600 * 1000);
  const inThreeHours = new Date(Date.now() + 3 * 3600 * 1000);
  const inThirtyDays = new Date(Date.now() + 30 * 24 * 3600 * 1000);

  // 12 Suppliers across Bengaluru & surrounding districts
  const suppliers = await Supplier.insertMany([
    {
      name: 'Koramangala Central Relief Depot',
      type: 'warehouse',
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      address: '80 Feet Road, 4th Block, Koramangala',
      district: 'Bengaluru South',
      operatingHours: '24x7 Emergency Operations',
      inventory: [
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 650, unit: 'cans', minThreshold: 100 },
        { item: 'Ready-to-Eat Meal Kits', category: 'food', quantity: 1200, unit: 'packs', expiryDate: inThirtyDays, minThreshold: 200 },
        { item: 'Thermal Blankets', category: 'shelter', quantity: 500, unit: 'units', minThreshold: 80 },
        { item: 'Tarpaulin Sheets', category: 'shelter', quantity: 300, unit: 'sheets', minThreshold: 50 },
      ],
      contact: { phone: '+91-80-25530101', email: 'koramangala@reliefgrid.org' },
      reliabilityScore: 96,
      avgResponseMins: 12,
      isActive: true,
    },
    {
      name: 'Indiranagar MedCare Pharmacy',
      type: 'pharmacy',
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      address: '100 Feet Road, HAL 2nd Stage, Indiranagar',
      district: 'Bengaluru East',
      operatingHours: '24x7 Emergency Pharmacy',
      inventory: [
        { item: 'Trauma First-Aid Kits', category: 'medicine', quantity: 380, unit: 'kits', expiryDate: inThirtyDays, minThreshold: 60 },
        { item: 'ORS & Electrolyte Packs', category: 'medicine', quantity: 1500, unit: 'sachets', expiryDate: inThirtyDays, minThreshold: 250 },
        { item: 'Antibiotic & IV Fluid Packs', category: 'medicine', quantity: 260, unit: 'boxes', expiryDate: inThirtyDays, minThreshold: 50 },
        { item: 'Hygiene & Sanitization Kits', category: 'hygiene', quantity: 420, unit: 'kits', minThreshold: 70 },
      ],
      contact: { phone: '+91-80-25214499', email: 'indiranagar.med@reliefgrid.org' },
      reliabilityScore: 94,
      avgResponseMins: 15,
      isActive: true,
    },
    {
      name: 'Peenya Industrial Food Hub',
      type: 'warehouse',
      location: { type: 'Point', coordinates: [77.5197, 13.0285] },
      address: 'Peenya Industrial Area Phase II, Tumkur Road',
      district: 'Bengaluru North-West',
      operatingHours: '24x7 Logistics Hub',
      inventory: [
        { item: 'Ready-to-Eat Meal Kits', category: 'food', quantity: 2400, unit: 'packs', expiryDate: inThirtyDays, minThreshold: 300 },
        { item: 'Dry Ration & Rice Bags (25kg)', category: 'food', quantity: 480, unit: 'bags', minThreshold: 80 },
        { item: 'Solar Lanterns', category: 'shelter', quantity: 340, unit: 'units', minThreshold: 50 },
      ],
      contact: { phone: '+91-80-28391122', email: 'peenya.hub@reliefgrid.org' },
      reliabilityScore: 93,
      avgResponseMins: 18,
      isActive: true,
    },
    {
      name: 'Bellandur AquaPure Plant',
      type: 'water',
      location: { type: 'Point', coordinates: [77.6762, 12.9279] },
      address: 'Outer Ring Road Service Lane, Bellandur',
      district: 'Bengaluru East',
      operatingHours: '05:00 - 23:00',
      inventory: [
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 980, unit: 'cans', minThreshold: 150 },
        { item: 'Water Purification Tablets', category: 'water', quantity: 3000, unit: 'strips', minThreshold: 400 },
      ],
      contact: { phone: '+91-80-25740988', email: 'aquapure@reliefgrid.org' },
      reliabilityScore: 87,
      avgResponseMins: 22,
      isActive: true,
    },
    {
      name: 'Electronic City Fuel & GenSet Hub',
      type: 'fuel',
      location: { type: 'Point', coordinates: [77.6602, 12.8452] },
      address: 'Hosur Road, Electronic City Phase 1',
      district: 'Bengaluru South',
      operatingHours: '24x7 Emergency Fuel',
      inventory: [
        { item: 'Diesel Jerrycans (20L)', category: 'fuel', quantity: 420, unit: 'cans', minThreshold: 60 },
        { item: 'Portable Generator Fuel Packs', category: 'fuel', quantity: 180, unit: 'units', minThreshold: 30 },
        { item: 'Solar Lanterns', category: 'shelter', quantity: 140, unit: 'units', minThreshold: 25 },
      ],
      contact: { phone: '+91-80-28520045', email: 'ecity.fuel@reliefgrid.org' },
      reliabilityScore: 91,
      avgResponseMins: 16,
      isActive: true,
    },
    {
      name: 'Whitefield FreshGrocer Depot',
      type: 'grocery',
      location: { type: 'Point', coordinates: [77.7499, 12.9698] },
      address: 'ITPL Main Road, Whitefield',
      district: 'Bengaluru East',
      operatingHours: '06:00 - 23:00',
      inventory: [
        { item: 'Ready-to-Eat Meal Kits', category: 'food', quantity: 820, unit: 'packs', expiryDate: inThirtyDays, minThreshold: 120 },
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 540, unit: 'cans', minThreshold: 80 },
        { item: 'Baby Milk & Nutrition Packs', category: 'food', quantity: 290, unit: 'packs', expiryDate: inThirtyDays, minThreshold: 50 },
        { item: 'Hygiene & Sanitization Kits', category: 'hygiene', quantity: 310, unit: 'kits', minThreshold: 50 },
      ],
      contact: { phone: '+91-80-28451234', email: 'whitefield.grocer@reliefgrid.org' },
      reliabilityScore: 89,
      avgResponseMins: 20,
      isActive: true,
    },
    {
      name: 'Yelahanka Airbase Logistics Warehouse',
      type: 'warehouse',
      location: { type: 'Point', coordinates: [77.5963, 13.1007] },
      address: 'BB Road, Yelahanka New Town',
      district: 'Bengaluru North',
      operatingHours: '24x7 Rapid Dispatch',
      inventory: [
        { item: 'Inflatable Rescue Rafts', category: 'shelter', quantity: 45, unit: 'units', minThreshold: 10 },
        { item: 'Thermal Blankets', category: 'shelter', quantity: 900, unit: 'units', minThreshold: 150 },
        { item: 'Tarpaulin Sheets', category: 'shelter', quantity: 620, unit: 'sheets', minThreshold: 100 },
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 780, unit: 'cans', minThreshold: 120 },
      ],
      contact: { phone: '+91-80-28460331', email: 'yelahanka.depot@reliefgrid.org' },
      reliabilityScore: 98,
      avgResponseMins: 10,
      isActive: true,
    },
    {
      name: 'Kengeri South Medicine Depot',
      type: 'pharmacy',
      location: { type: 'Point', coordinates: [77.4826, 12.9077] },
      address: 'Mysore Road Satellite Town, Kengeri',
      district: 'Bengaluru South-West',
      operatingHours: '24x7 Medical Supply',
      inventory: [
        { item: 'Trauma First-Aid Kits', category: 'medicine', quantity: 310, unit: 'kits', minThreshold: 50 },
        { item: 'Antibiotic & IV Fluid Packs', category: 'medicine', quantity: 220, unit: 'boxes', minThreshold: 40 },
        { item: 'ORS & Electrolyte Packs', category: 'medicine', quantity: 1100, unit: 'sachets', minThreshold: 200 },
      ],
      contact: { phone: '+91-80-28486510', email: 'kengeri.med@reliefgrid.org' },
      reliabilityScore: 90,
      avgResponseMins: 19,
      isActive: true,
    },
    {
      name: 'Yeshwanthpur Grain & Ration Hub',
      type: 'grocery',
      location: { type: 'Point', coordinates: [77.5549, 13.025] },
      address: 'APMC Yard, Yeshwanthpur',
      district: 'Bengaluru North-West',
      operatingHours: '05:00 - 22:00',
      inventory: [
        { item: 'Dry Ration & Rice Bags (25kg)', category: 'food', quantity: 850, unit: 'bags', minThreshold: 150 },
        { item: 'Ready-to-Eat Meal Kits', category: 'food', quantity: 960, unit: 'packs', minThreshold: 150 },
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 400, unit: 'cans', minThreshold: 80 },
      ],
      contact: { phone: '+91-80-23370911', email: 'yeshwanthpur.apmc@reliefgrid.org' },
      reliabilityScore: 92,
      avgResponseMins: 17,
      isActive: true,
    },
    {
      name: 'Hoskote Rural Water & Shelter Depot',
      type: 'water',
      location: { type: 'Point', coordinates: [77.798, 13.0707] },
      address: 'NH-75 Old Madras Road, Hoskote',
      district: 'Bengaluru Rural',
      operatingHours: '24x7 Rural Relief',
      inventory: [
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 1100, unit: 'cans', minThreshold: 150 },
        { item: 'Water Purification Tablets', category: 'water', quantity: 2400, unit: 'strips', minThreshold: 300 },
        { item: 'Tarpaulin Sheets', category: 'shelter', quantity: 400, unit: 'sheets', minThreshold: 60 },
      ],
      contact: { phone: '+91-80-27931188', email: 'hoskote.relief@reliefgrid.org' },
      reliabilityScore: 88,
      avgResponseMins: 24,
      isActive: true,
    },
    {
      name: 'Devanahalli North Emergency Store',
      type: 'warehouse',
      location: { type: 'Point', coordinates: [77.7112, 13.2473] },
      address: 'Airport Bypass Road, Devanahalli',
      district: 'Bengaluru Rural',
      operatingHours: '24x7 Airport Corridor',
      inventory: [
        { item: 'Diesel Jerrycans (20L)', category: 'fuel', quantity: 350, unit: 'cans', minThreshold: 60 },
        { item: 'Thermal Blankets', category: 'shelter', quantity: 600, unit: 'units', minThreshold: 100 },
        { item: 'Trauma First-Aid Kits', category: 'medicine', quantity: 240, unit: 'kits', minThreshold: 40 },
      ],
      contact: { phone: '+91-80-27681002', email: 'devanahalli.store@reliefgrid.org' },
      reliabilityScore: 95,
      avgResponseMins: 14,
      isActive: true,
    },
    {
      name: 'Ramanagara Highway Fuel & Aid Station',
      type: 'fuel',
      location: { type: 'Point', coordinates: [77.2812, 12.715] },
      address: 'BM Road NH-275, Ramanagara',
      district: 'Ramanagara',
      operatingHours: '24x7 Highway Station',
      inventory: [
        { item: 'Diesel Jerrycans (20L)', category: 'fuel', quantity: 280, unit: 'cans', minThreshold: 50 },
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 450, unit: 'cans', minThreshold: 80 },
        { item: 'Hygiene & Sanitization Kits', category: 'hygiene', quantity: 200, unit: 'kits', minThreshold: 40 },
      ],
      contact: { phone: '+91-80-27273344', email: 'ramanagara.aid@reliefgrid.org' },
      reliabilityScore: 85,
      avgResponseMins: 26,
      isActive: true,
    },
  ]);

  // 6 Relief Centers
  const centers = await ReliefCenter.insertMany([
    {
      name: 'Victoria Hospital Emergency Wing',
      type: 'hospital',
      location: { type: 'Point', coordinates: [77.5738, 12.9634] },
      district: 'Bengaluru Central',
      population: 680,
      capacity: 850,
      contactPerson: 'Dr. Kavitha Rao (+91-98450-11223)',
      needs: [
        { item: 'Antibiotic & IV Fluid Packs', quantityNeeded: 90, quantityReceived: 20, priority: 'critical', deadline: inThreeHours },
        { item: 'Diesel Jerrycans (20L)', quantityNeeded: 60, quantityReceived: 0, priority: 'high', deadline: inSixHours },
      ],
    },
    {
      name: 'Bellandur Lakeview Flood Shelter',
      type: 'shelter',
      location: { type: 'Point', coordinates: [77.674, 12.9312] },
      district: 'Bengaluru East',
      population: 1420,
      capacity: 1600,
      contactPerson: 'Arjun Deshmukh (+91-98801-44556)',
      needs: [
        { item: 'Drinking Water (20L Can)', quantityNeeded: 220, quantityReceived: 40, priority: 'critical', deadline: inThreeHours },
        { item: 'Ready-to-Eat Meal Kits', quantityNeeded: 400, quantityReceived: 120, priority: 'high', deadline: inSixHours },
      ],
    },
    {
      name: 'Yelahanka Community Relief Hall',
      type: 'community-hall',
      location: { type: 'Point', coordinates: [77.5905, 13.0955] },
      district: 'Bengaluru North',
      population: 520,
      capacity: 900,
      contactPerson: 'Meenakshi Sundaram (+91-99002-77889)',
      needs: [
        { item: 'Thermal Blankets', quantityNeeded: 200, quantityReceived: 50, priority: 'medium', deadline: inTwoDays },
        { item: 'Hygiene & Sanitization Kits', quantityNeeded: 150, quantityReceived: 0, priority: 'medium', deadline: inTwoDays },
      ],
    },
    {
      name: 'Electronic City Phase-2 Shelter',
      type: 'shelter',
      location: { type: 'Point', coordinates: [77.6712, 12.8399] },
      district: 'Bengaluru South',
      population: 890,
      capacity: 1100,
      contactPerson: 'Raghavendra Kulkarni (+91-97412-33221)',
      needs: [
        { item: 'Ready-to-Eat Meal Kits', quantityNeeded: 300, quantityReceived: 100, priority: 'high', deadline: inSixHours },
        { item: 'Solar Lanterns', quantityNeeded: 80, quantityReceived: 20, priority: 'low', deadline: inTwoDays },
      ],
    },
    {
      name: 'Whitefield Hope Trauma Hospital',
      type: 'hospital',
      location: { type: 'Point', coordinates: [77.7345, 12.9766] },
      district: 'Bengaluru East',
      population: 430,
      capacity: 600,
      contactPerson: 'Dr. Naveen Shetty (+91-98455-90876)',
      needs: [
        { item: 'Trauma First-Aid Kits', quantityNeeded: 100, quantityReceived: 30, priority: 'critical', deadline: inThreeHours },
        { item: 'ORS & Electrolyte Packs', quantityNeeded: 300, quantityReceived: 100, priority: 'high', deadline: inSixHours },
      ],
    },
    {
      name: 'Ramanagara Flood Relief Camp',
      type: 'community-hall',
      location: { type: 'Point', coordinates: [77.289, 12.724] },
      district: 'Ramanagara',
      population: 1150,
      capacity: 1300,
      contactPerson: 'Shashikala Gowda (+91-94481-66554)',
      needs: [
        { item: 'Drinking Water (20L Can)', quantityNeeded: 180, quantityReceived: 20, priority: 'critical', deadline: inThreeHours },
        { item: 'Tarpaulin Sheets', quantityNeeded: 140, quantityReceived: 0, priority: 'high', deadline: inSixHours },
      ],
    },
  ]);

  // 3 Active Disaster Zones around Bengaluru
  const zones = await DisasterZone.insertMany([
    {
      name: 'Bellandur-Varthur Flood Belt',
      type: 'flood',
      polygon: { type: 'Polygon', coordinates: createCirclePolygon(77.685, 12.936, 1.9) },
      severity: 4,
      source: 'weather',
      rainfallMm: 118,
      windKmh: 38,
      active: true,
      expiresAt: inSixHours,
      description: 'Severe urban lake overflow along Outer Ring Road Bellandur-Varthur stretch; low-clearance vehicles advised to detour.',
    },
    {
      name: 'Hebbal Flyover Storm Waterlogging',
      type: 'storm',
      polygon: { type: 'Polygon', coordinates: createCirclePolygon(77.591, 13.0358, 1.4) },
      severity: 3,
      source: 'weather',
      rainfallMm: 76,
      windKmh: 62,
      active: true,
      expiresAt: inSixHours,
      description: 'Heavy squall and waterlogging near Hebbal Ring Road junction slowing northbound traffic.',
    },
    {
      name: 'Kengeri-Ramanagara NH-275 Landslide',
      type: 'landslide',
      polygon: { type: 'Polygon', coordinates: createCirclePolygon(77.412, 12.832, 1.6) },
      severity: 5,
      source: 'manual',
      rainfallMm: 94,
      windKmh: 28,
      active: true,
      expiresAt: inTwoDays,
      description: 'Slope failure blocking 2 lanes on Mysore Road corridor near Bidadi; heavy trucks must reroute.',
    },
  ]);

  // 15 Vehicles across Bengaluru
  const vehicles = await Vehicle.insertMany([
    {
      vehicleId: 'RG-TRK-01',
      type: 'truck',
      capacityKg: 4500,
      fuelLevel: 88,
      driverName: 'Manjunath K.',
      driverPhone: '+91-98451-10001',
      currentLocation: { type: 'Point', coordinates: [77.6245, 12.9352] },
      speedKmh: 36,
      heading: 75,
      status: 'enroute',
      canCrossFlood: true,
    },
    {
      vehicleId: 'RG-TRK-02',
      type: 'truck',
      capacityKg: 5000,
      fuelLevel: 76,
      driverName: 'Suresh Babu',
      driverPhone: '+91-98451-10002',
      currentLocation: { type: 'Point', coordinates: [77.535, 13.012] },
      speedKmh: 42,
      heading: 140,
      status: 'enroute',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-VAN-03',
      type: 'van',
      capacityKg: 1400,
      fuelLevel: 92,
      driverName: 'Prakash Nair',
      driverPhone: '+91-98451-10003',
      currentLocation: { type: 'Point', coordinates: [77.6408, 12.9784] },
      speedKmh: 44,
      heading: 245,
      status: 'enroute',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-VAN-04',
      type: 'van',
      capacityKg: 1500,
      fuelLevel: 64,
      driverName: 'Deepak Sharma',
      driverPhone: '+91-98451-10004',
      currentLocation: { type: 'Point', coordinates: [77.7499, 12.9698] },
      speedKmh: 0,
      heading: 0,
      status: 'idle',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-BOAT-05',
      type: 'boat',
      capacityKg: 1200,
      fuelLevel: 95,
      driverName: 'Harish Shetty',
      driverPhone: '+91-98451-10005',
      currentLocation: { type: 'Point', coordinates: [77.669, 12.931] },
      speedKmh: 18,
      heading: 90,
      status: 'enroute',
      canCrossFlood: true,
    },
    {
      vehicleId: 'RG-DRONE-06',
      type: 'drone',
      capacityKg: 35,
      fuelLevel: 84,
      driverName: 'Autonomous Pilot A1',
      driverPhone: '+91-80-40001006',
      currentLocation: { type: 'Point', coordinates: [77.641, 12.975] },
      speedKmh: 58,
      heading: 92,
      status: 'enroute',
      canCrossFlood: true,
    },
    {
      vehicleId: 'RG-BIKE-07',
      type: 'bike',
      capacityKg: 45,
      fuelLevel: 79,
      driverName: 'Karthik Gowda',
      driverPhone: '+91-98451-10007',
      currentLocation: { type: 'Point', coordinates: [77.576, 12.961] },
      speedKmh: 0,
      heading: 0,
      status: 'idle',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-TRK-08',
      type: 'truck',
      capacityKg: 6000,
      fuelLevel: 91,
      driverName: 'Venkatesh Murthy',
      driverPhone: '+91-98451-10008',
      currentLocation: { type: 'Point', coordinates: [77.5963, 13.1007] },
      speedKmh: 0,
      heading: 180,
      status: 'idle',
      canCrossFlood: true,
    },
    {
      vehicleId: 'RG-VAN-09',
      type: 'van',
      capacityKg: 1600,
      fuelLevel: 70,
      driverName: 'Imran Pasha',
      driverPhone: '+91-98451-10009',
      currentLocation: { type: 'Point', coordinates: [77.4826, 12.9077] },
      speedKmh: 0,
      heading: 210,
      status: 'blocked',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-TRK-10',
      type: 'truck',
      capacityKg: 4800,
      fuelLevel: 82,
      driverName: 'Ramesh Reddy',
      driverPhone: '+91-98451-10010',
      currentLocation: { type: 'Point', coordinates: [77.6602, 12.8452] },
      speedKmh: 0,
      heading: 0,
      status: 'idle',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-BOAT-11',
      type: 'boat',
      capacityKg: 1000,
      fuelLevel: 90,
      driverName: 'Nagaraj Rao',
      driverPhone: '+91-98451-10011',
      currentLocation: { type: 'Point', coordinates: [77.798, 13.0707] },
      speedKmh: 0,
      heading: 0,
      status: 'idle',
      canCrossFlood: true,
    },
    {
      vehicleId: 'RG-DRONE-12',
      type: 'drone',
      capacityKg: 40,
      fuelLevel: 96,
      driverName: 'Autonomous Pilot A2',
      driverPhone: '+91-80-40001012',
      currentLocation: { type: 'Point', coordinates: [77.7112, 13.2473] },
      speedKmh: 0,
      heading: 0,
      status: 'idle',
      canCrossFlood: true,
    },
    {
      vehicleId: 'RG-VAN-13',
      type: 'van',
      capacityKg: 1500,
      fuelLevel: 68,
      driverName: 'Santosh Kumar',
      driverPhone: '+91-98451-10013',
      currentLocation: { type: 'Point', coordinates: [77.5549, 13.025] },
      speedKmh: 38,
      heading: 165,
      status: 'assigned',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-BIKE-14',
      type: 'bike',
      capacityKg: 50,
      fuelLevel: 88,
      driverName: 'Anil Verma',
      driverPhone: '+91-98451-10014',
      currentLocation: { type: 'Point', coordinates: [77.624, 12.942] },
      speedKmh: 0,
      heading: 0,
      status: 'delivered',
      canCrossFlood: false,
    },
    {
      vehicleId: 'RG-TRK-15',
      type: 'truck',
      capacityKg: 5200,
      fuelLevel: 85,
      driverName: 'Basavaraj Patil',
      driverPhone: '+91-98451-10015',
      currentLocation: { type: 'Point', coordinates: [77.2812, 12.715] },
      speedKmh: 0,
      heading: 45,
      status: 'idle',
      canCrossFlood: true,
    },
  ]);

  const now = new Date();

  // 10 Sample Orders across different statuses
  const orders = await Order.insertMany([
    {
      orderNumber: 'ORD-2026-101',
      items: [{ item: 'Drinking Water (20L Can)', category: 'water', quantity: 140, unit: 'cans' }],
      supplierId: suppliers[0]._id, // Koramangala
      destinationCenterId: centers[1]._id, // Bellandur
      vehicleId: vehicles[0]._id, // RG-TRK-01
      status: 'in_transit',
      priority: 'critical',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.6245, 12.9352],
            [77.648, 12.926],
            [77.664, 12.922],
            [77.674, 12.9312],
          ],
        },
        distanceKm: 7.4,
        etaMin: 16,
        riskScore: 34,
        avoidedZones: [zones[0]._id],
      },
      approvalRequired: false,
      approvedBy: 'Auto-Approved (Low Risk)',
      decisionExplanation: {
        summary: 'Koramangala Depot has 650 cans (100% coverage) with 96% reliability and pairs with flood-capable RG-TRK-01 via southern Sarjapur detour.',
        priorityScore: 91,
        provider: 'gemini',
        alternativesConsidered: [
          {
            supplierName: 'Bellandur AquaPure Plant',
            vehicleId: 'RG-BOAT-05',
            routeDistanceKm: 1.2,
            riskScore: 76,
            matchScore: 78.4,
            rejectedReason: 'Approach road intersects Bellandur-Varthur Flood Belt (riskScore 76); truck diverted via southern bypass.',
          },
          {
            supplierName: 'Whitefield FreshGrocer Depot',
            vehicleId: 'RG-VAN-04',
            routeDistanceKm: 12.1,
            riskScore: 68,
            matchScore: 72.0,
            rejectedReason: 'Longer distance (12.1km) and standard van lacks flood-clearance capability.',
          },
        ],
      },
      timeline: [
        { status: 'proposed', time: new Date(now.getTime() - 25 * 60000), note: 'Proposed by OrderCoordinatorAgent' },
        { status: 'dispatched', time: new Date(now.getTime() - 20 * 60000), note: 'Dispatched RG-TRK-01 via southern detour' },
        { status: 'in_transit', time: new Date(now.getTime() - 12 * 60000), note: 'En route along Sarjapur-Agara bypass' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-102',
      items: [{ item: 'Antibiotic & IV Fluid Packs', category: 'medicine', quantity: 60, unit: 'boxes' }],
      supplierId: suppliers[1]._id, // Indiranagar
      destinationCenterId: centers[0]._id, // Victoria Hospital
      vehicleId: vehicles[2]._id, // RG-VAN-03
      status: 'in_transit',
      priority: 'critical',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.6408, 12.9784],
            [77.615, 12.974],
            [77.594, 12.968],
            [77.5738, 12.9634],
          ],
        },
        distanceKm: 8.6,
        etaMin: 19,
        riskScore: 18,
        avoidedZones: [],
      },
      approvalRequired: false,
      approvedBy: 'Auto-Approved (Low Risk)',
      decisionExplanation: {
        summary: 'Koramangala Depot has 650 cans (100% coverage) with 96% reliability and pairs with flood-capable RG-TRK-01 via southern Sarjapur detour.',
        priorityScore: 91,
        provider: 'gemini',
        alternativesConsidered: [
          {
            supplierName: 'Bellandur AquaPure Plant',
            vehicleId: 'RG-BOAT-05',
            routeDistanceKm: 1.2,
            riskScore: 76,
            matchScore: 78.4,
            rejectedReason: 'Approach road intersects Bellandur-Varthur Flood Belt (riskScore 76); truck diverted via southern bypass.',
          },
          {
            supplierName: 'Whitefield FreshGrocer Depot',
            vehicleId: 'RG-VAN-04',
            routeDistanceKm: 12.1,
            riskScore: 68,
            matchScore: 72.0,
            rejectedReason: 'Longer distance (12.1km) and standard van lacks flood-clearance capability.',
          },
        ],
      },
      timeline: [
        { status: 'proposed', time: new Date(now.getTime() - 18 * 60000), note: 'Urgent hospital medical replenishment' },
        { status: 'in_transit', time: new Date(now.getTime() - 10 * 60000), note: 'RG-VAN-03 navigating MG Road corridor' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-103',
      items: [{ item: 'Trauma First-Aid Kits', category: 'medicine', quantity: 25, unit: 'kits' }],
      supplierId: suppliers[1]._id, // Indiranagar
      destinationCenterId: centers[4]._id, // Whitefield Hope
      vehicleId: vehicles[5]._id, // RG-DRONE-06
      status: 'in_transit',
      priority: 'critical',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.6408, 12.9784],
            [77.688, 12.977],
            [77.7345, 12.9766],
          ],
        },
        distanceKm: 10.2,
        etaMin: 11,
        riskScore: 12,
        avoidedZones: [],
      },
      approvalRequired: false,
      approvedBy: 'Auto-Approved (Aerial Corridor)',
      timeline: [
        { status: 'dispatched', time: new Date(now.getTime() - 8 * 60000), note: 'Drone airlift dispatched to bypass ORR congestion' },
        { status: 'in_transit', time: new Date(now.getTime() - 5 * 60000), note: 'Cruising at 58 km/h' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-104',
      items: [{ item: 'Ready-to-Eat Meal Kits', category: 'food', quantity: 220, unit: 'packs' }],
      supplierId: suppliers[2]._id, // Peenya
      destinationCenterId: centers[0]._id, // Victoria
      vehicleId: vehicles[1]._id, // RG-TRK-02
      status: 'rerouted',
      priority: 'high',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.5197, 13.0285],
            [77.538, 12.998],
            [77.556, 12.979],
            [77.5738, 12.9634],
          ],
        },
        distanceKm: 11.3,
        etaMin: 24,
        riskScore: 41,
        avoidedZones: [zones[1]._id],
      },
      approvalRequired: false,
      approvedBy: 'ReplanningAgent',
      timeline: [
        { status: 'in_transit', time: new Date(now.getTime() - 30 * 60000), note: 'Initial dispatch via Rajajinagar' },
        { status: 'rerouted', time: new Date(now.getTime() - 7 * 60000), note: 'Rerouted away from Hebbal storm cell' },
      ],
      createdBy: 'ReplanningAgent',
    },
    {
      orderNumber: 'ORD-2026-105',
      items: [{ item: 'Drinking Water (20L Can)', category: 'water', quantity: 60, unit: 'cans' }],
      supplierId: suppliers[3]._id, // Bellandur AquaPure
      destinationCenterId: centers[1]._id, // Bellandur Shelter
      vehicleId: vehicles[4]._id, // RG-BOAT-05
      status: 'in_transit',
      priority: 'critical',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.6762, 12.9279],
            [77.675, 12.9295],
            [77.674, 12.9312],
          ],
        },
        distanceKm: 0.9,
        etaMin: 6,
        riskScore: 48,
        avoidedZones: [],
      },
      approvalRequired: false,
      approvedBy: 'Auto-Approved (Flood-Capable Boat)',
      timeline: [
        { status: 'dispatched', time: new Date(now.getTime() - 6 * 60000), note: 'Amphibious boat deployed across flooded access lane' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-106',
      items: [{ item: 'Tarpaulin Sheets', category: 'shelter', quantity: 140, unit: 'sheets' }],
      supplierId: suppliers[7]._id, // Kengeri
      destinationCenterId: centers[5]._id, // Ramanagara
      vehicleId: vehicles[8]._id, // RG-VAN-09 (blocked)
      status: 'failed',
      priority: 'high',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.4826, 12.9077],
            [77.412, 12.832],
            [77.289, 12.724],
          ],
        },
        distanceKm: 29.8,
        etaMin: 65,
        riskScore: 86,
        avoidedZones: [],
      },
      approvalRequired: true,
      approvedBy: 'Command Operator',
      timeline: [
        { status: 'dispatched', time: new Date(now.getTime() - 45 * 60000), note: 'Dispatched via NH-275' },
        { status: 'failed', time: new Date(now.getTime() - 14 * 60000), note: 'Halted by Kengeri-Ramanagara landslide; awaiting reassignment' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-107',
      items: [
        { item: 'Drinking Water (20L Can)', category: 'water', quantity: 180, unit: 'cans' },
        { item: 'Hygiene & Sanitization Kits', category: 'hygiene', quantity: 100, unit: 'kits' },
      ],
      supplierId: suppliers[11]._id, // Ramanagara Station
      destinationCenterId: centers[5]._id, // Ramanagara Camp
      vehicleId: null,
      status: 'proposed',
      priority: 'critical',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.2812, 12.715],
            [77.289, 12.724],
          ],
        },
        distanceKm: 1.8,
        etaMin: 7,
        riskScore: 68,
        avoidedZones: [zones[2]._id],
      },
      approvalRequired: true,
      approvedBy: null,
      decisionExplanation: {
        summary: 'Ramanagara Highway Station is only 1.8km from the camp, but nearby NH-275 landslide elevates corridor riskScore to 68, triggering mandatory human sign-off.',
        priorityScore: 94,
        provider: 'gemini',
        alternativesConsidered: [
          {
            supplierName: 'Kengeri South Medicine Depot',
            vehicleId: 'RG-VAN-09',
            routeDistanceKm: 28.4,
            riskScore: 89,
            matchScore: 52.1,
            rejectedReason: 'Direct NH-275 corridor blocked by active severity-5 landslide zone (riskScore 89).',
          },
        ],
      },
      timeline: [
        { status: 'proposed', time: new Date(now.getTime() - 4 * 60000), note: 'High risk corridor (score 68) — requires human approval' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-108',
      items: [{ item: 'Dry Ration & Rice Bags (25kg)', category: 'food', quantity: 90, unit: 'bags' }],
      supplierId: suppliers[8]._id, // Yeshwanthpur
      destinationCenterId: centers[2]._id, // Yelahanka
      vehicleId: vehicles[12]._id, // RG-VAN-13
      status: 'dispatched',
      priority: 'medium',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.5549, 13.025],
            [77.565, 13.065],
            [77.5905, 13.0955],
          ],
        },
        distanceKm: 10.9,
        etaMin: 22,
        riskScore: 29,
        avoidedZones: [zones[1]._id],
      },
      approvalRequired: false,
      approvedBy: 'Auto-Approved (Low Risk)',
      decisionExplanation: {
        summary: 'Koramangala Depot has 650 cans (100% coverage) with 96% reliability and pairs with flood-capable RG-TRK-01 via southern Sarjapur detour.',
        priorityScore: 91,
        provider: 'gemini',
        alternativesConsidered: [
          {
            supplierName: 'Bellandur AquaPure Plant',
            vehicleId: 'RG-BOAT-05',
            routeDistanceKm: 1.2,
            riskScore: 76,
            matchScore: 78.4,
            rejectedReason: 'Approach road intersects Bellandur-Varthur Flood Belt (riskScore 76); truck diverted via southern bypass.',
          },
          {
            supplierName: 'Whitefield FreshGrocer Depot',
            vehicleId: 'RG-VAN-04',
            routeDistanceKm: 12.1,
            riskScore: 68,
            matchScore: 72.0,
            rejectedReason: 'Longer distance (12.1km) and standard van lacks flood-clearance capability.',
          },
        ],
      },
      timeline: [
        { status: 'approved', time: new Date(now.getTime() - 15 * 60000), note: 'Auto-approved; detours west of Hebbal storm zone' },
        { status: 'dispatched', time: new Date(now.getTime() - 9 * 60000), note: 'Loading completed at APMC Yard' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-109',
      items: [{ item: 'Diesel Jerrycans (20L)', category: 'fuel', quantity: 50, unit: 'cans' }],
      supplierId: suppliers[4]._id, // Electronic City Fuel
      destinationCenterId: centers[3]._id, // Electronic City Shelter
      vehicleId: null,
      status: 'approved',
      priority: 'high',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.6602, 12.8452],
            [77.6712, 12.8399],
          ],
        },
        distanceKm: 1.6,
        etaMin: 6,
        riskScore: 14,
        avoidedZones: [],
      },
      approvalRequired: false,
      approvedBy: 'Command Operator',
      timeline: [
        { status: 'proposed', time: new Date(now.getTime() - 11 * 60000), note: 'Generator fuel requested' },
        { status: 'approved', time: new Date(now.getTime() - 3 * 60000), note: 'Approved; awaiting vehicle assignment' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
    {
      orderNumber: 'ORD-2026-110',
      items: [{ item: 'ORS & Electrolyte Packs', category: 'medicine', quantity: 200, unit: 'sachets' }],
      supplierId: suppliers[0]._id, // Koramangala
      destinationCenterId: centers[1]._id, // Bellandur
      vehicleId: vehicles[13]._id, // RG-BIKE-14
      status: 'delivered',
      priority: 'high',
      route: {
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.6245, 12.9352],
            [77.651, 12.932],
            [77.674, 12.9312],
          ],
        },
        distanceKm: 6.1,
        etaMin: 15,
        riskScore: 22,
        avoidedZones: [],
      },
      approvalRequired: false,
      approvedBy: 'Auto-Approved (Low Risk)',
      decisionExplanation: {
        summary: 'Koramangala Depot has 650 cans (100% coverage) with 96% reliability and pairs with flood-capable RG-TRK-01 via southern Sarjapur detour.',
        priorityScore: 91,
        provider: 'gemini',
        alternativesConsidered: [
          {
            supplierName: 'Bellandur AquaPure Plant',
            vehicleId: 'RG-BOAT-05',
            routeDistanceKm: 1.2,
            riskScore: 76,
            matchScore: 78.4,
            rejectedReason: 'Approach road intersects Bellandur-Varthur Flood Belt (riskScore 76); truck diverted via southern bypass.',
          },
          {
            supplierName: 'Whitefield FreshGrocer Depot',
            vehicleId: 'RG-VAN-04',
            routeDistanceKm: 12.1,
            riskScore: 68,
            matchScore: 72.0,
            rejectedReason: 'Longer distance (12.1km) and standard van lacks flood-clearance capability.',
          },
        ],
      },
      timeline: [
        { status: 'dispatched', time: new Date(now.getTime() - 55 * 60000), note: 'Rapid bike courier dispatched' },
        { status: 'delivered', time: new Date(now.getTime() - 35 * 60000), note: 'Signed by Arjun Deshmukh at Bellandur Shelter' },
      ],
      createdBy: 'OrderCoordinatorAgent',
    },
  ]);

  // Link vehicles to active orders
  await Promise.all([
    Vehicle.findByIdAndUpdate(vehicles[0]._id, { assignedOrderId: orders[0]._id }),
    Vehicle.findByIdAndUpdate(vehicles[2]._id, { assignedOrderId: orders[1]._id }),
    Vehicle.findByIdAndUpdate(vehicles[5]._id, { assignedOrderId: orders[2]._id }),
    Vehicle.findByIdAndUpdate(vehicles[1]._id, { assignedOrderId: orders[3]._id }),
    Vehicle.findByIdAndUpdate(vehicles[4]._id, { assignedOrderId: orders[4]._id }),
    Vehicle.findByIdAndUpdate(vehicles[8]._id, { assignedOrderId: orders[5]._id }),
    Vehicle.findByIdAndUpdate(vehicles[12]._id, { assignedOrderId: orders[7]._id }),
  ]);

  // Seed initial AgentLogs & Alerts
  await AgentLog.insertMany([
    {
      agent: 'WeatherMonitorAgent',
      action: 'DETECT_FLOOD_RISK',
      reasoning: 'Open-Meteo telemetry indicates 118mm/24h cumulative rainfall around Bellandur-Varthur catchment. Flagged severity 4 flood polygon to protect low-clearance supply trucks.',
      confidence: 0.94,
      inputSummary: '6 relief center weather grid points across Bengaluru',
      outputSummary: 'Activated Bellandur-Varthur Flood Belt (severity 4)',
      durationMs: 412,
      timestamp: new Date(now.getTime() - 18 * 60000),
    },
    {
      agent: 'RoutePlannerAgent',
      action: 'COMPUTE_SAFE_DETOUR',
      reasoning: 'Direct Outer Ring Road route for ORD-2026-101 intersects Bellandur Flood Belt. Generated southern Sarjapur-Agara waypoint detour reducing risk score from 82 to 34 (+1.9 km).',
      confidence: 0.91,
      inputSummary: 'Koramangala Depot -> Bellandur Shelter',
      outputSummary: 'Selected 7.4 km detour route (riskScore=34)',
      durationMs: 530,
      timestamp: new Date(now.getTime() - 15 * 60000),
    },
    {
      agent: 'OrderCoordinatorAgent',
      action: 'PROPOSE_APPROVAL_ORDER',
      reasoning: 'Ramanagara Relief Camp has critical water deficit (160 cans remaining). Highway corridor riskScore is 68 due to nearby landslide zone, so flagged ORD-2026-107 for human operator sign-off.',
      confidence: 0.88,
      inputSummary: 'Ramanagara Camp critical water need',
      outputSummary: 'Created ORD-2026-107 (status=proposed, approvalRequired=true)',
      durationMs: 685,
      timestamp: new Date(now.getTime() - 4 * 60000),
    },
  ]);

  await Alert.insertMany([
    {
      type: 'approval_required',
      severity: 'high',
      message: 'ORD-2026-107 (Ramanagara Flood Relief Camp water supply) requires operator approval (riskScore: 68).',
      relatedId: String(orders[6]._id),
      acknowledged: false,
    },
    {
      type: 'vehicle_blocked',
      severity: 'critical',
      message: 'Vehicle RG-VAN-09 blocked near Kengeri-Ramanagara NH-275 landslide zone.',
      relatedId: String(vehicles[8]._id),
      acknowledged: false,
    },
    {
      type: 'disaster_zone',
      severity: 'critical',
      message: 'Active Level 4 flood zone around Bellandur-Varthur; non-amphibious vehicles rerouted.',
      relatedId: String(zones[0]._id),
      acknowledged: false,
    },
  ]);

  return {
    suppliers: suppliers.length,
    vehicles: vehicles.length,
    centers: centers.length,
    zones: zones.length,
    orders: orders.length,
  };
}

async function runCliSeed() {
  await connectDB();
  const counts = await seedDatabase();
  logger.info('Seed', `Completed (${getDbMode()} mode)`, counts);
  await disconnectDB();
}

if (require.main === module) {
  runCliSeed().catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}

