export interface UnitDef {
  id: string;
  label: string;
  symbol: string;
  factor?: number; // multiplier to base unit
}

export interface UnitCategory {
  id: string;
  name: string;
  units: UnitDef[];
  custom?: boolean;
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    name: 'Length',
    units: [
      { id: 'm', label: 'Meter', symbol: 'm', factor: 1 },
      { id: 'km', label: 'Kilometer', symbol: 'km', factor: 1000 },
      { id: 'cm', label: 'Centimeter', symbol: 'cm', factor: 0.01 },
      { id: 'mm', label: 'Millimeter', symbol: 'mm', factor: 0.001 },
      { id: 'um', label: 'Micrometer', symbol: 'µm', factor: 1e-6 },
      { id: 'nm', label: 'Nanometer', symbol: 'nm', factor: 1e-9 },
      { id: 'mi', label: 'Mile', symbol: 'mi', factor: 1609.344 },
      { id: 'yd', label: 'Yard', symbol: 'yd', factor: 0.9144 },
      { id: 'ft', label: 'Foot', symbol: 'ft', factor: 0.3048 },
      { id: 'in', label: 'Inch', symbol: 'in', factor: 0.0254 },
      { id: 'nmi', label: 'Nautical Mile', symbol: 'nmi', factor: 1852 },
      { id: 'ly', label: 'Light Year', symbol: 'ly', factor: 9.4607304725808e15 },
    ],
  },
  {
    id: 'mass',
    name: 'Mass',
    units: [
      { id: 'kg', label: 'Kilogram', symbol: 'kg', factor: 1 },
      { id: 'g', label: 'Gram', symbol: 'g', factor: 0.001 },
      { id: 'mg', label: 'Milligram', symbol: 'mg', factor: 1e-6 },
      { id: 't', label: 'Metric Ton', symbol: 't', factor: 1000 },
      { id: 'lb', label: 'Pound', symbol: 'lb', factor: 0.45359237 },
      { id: 'oz', label: 'Ounce', symbol: 'oz', factor: 0.028349523125 },
      { id: 'u', label: 'Atomic Mass Unit', symbol: 'u', factor: 1.6605390666e-27 },
    ],
  },
  {
    id: 'temperature',
    name: 'Temperature',
    custom: true,
    units: [
      { id: 'C', label: 'Celsius', symbol: '°C' },
      { id: 'F', label: 'Fahrenheit', symbol: '°F' },
      { id: 'K', label: 'Kelvin', symbol: 'K' },
      { id: 'R', label: 'Rankine', symbol: '°R' },
    ],
  },
  {
    id: 'energy',
    name: 'Energy',
    units: [
      { id: 'J', label: 'Joule', symbol: 'J', factor: 1 },
      { id: 'kJ', label: 'Kilojoule', symbol: 'kJ', factor: 1000 },
      { id: 'cal', label: 'Calorie', symbol: 'cal', factor: 4.184 },
      { id: 'kcal', label: 'Kilocalorie', symbol: 'kcal', factor: 4184 },
      { id: 'Wh', label: 'Watt-hour', symbol: 'Wh', factor: 3600 },
      { id: 'kWh', label: 'Kilowatt-hour', symbol: 'kWh', factor: 3.6e6 },
      { id: 'eV', label: 'Electronvolt', symbol: 'eV', factor: 1.602176634e-19 },
      { id: 'BTU', label: 'BTU', symbol: 'BTU', factor: 1055.05585 },
    ],
  },
  {
    id: 'pressure',
    name: 'Pressure',
    units: [
      { id: 'Pa', label: 'Pascal', symbol: 'Pa', factor: 1 },
      { id: 'kPa', label: 'Kilopascal', symbol: 'kPa', factor: 1000 },
      { id: 'bar', label: 'Bar', symbol: 'bar', factor: 100000 },
      { id: 'atm', label: 'Atmosphere', symbol: 'atm', factor: 101325 },
      { id: 'psi', label: 'PSI', symbol: 'psi', factor: 6894.75729 },
      { id: 'mmHg', label: 'mmHg (Torr)', symbol: 'mmHg', factor: 133.322387 },
    ],
  },
  {
    id: 'speed',
    name: 'Speed',
    units: [
      { id: 'ms', label: 'Meters/second', symbol: 'm/s', factor: 1 },
      { id: 'kmh', label: 'Kilometers/hour', symbol: 'km/h', factor: 1 / 3.6 },
      { id: 'mph', label: 'Miles/hour', symbol: 'mph', factor: 0.44704 },
      { id: 'kn', label: 'Knot', symbol: 'kn', factor: 0.514444444 },
      { id: 'mach', label: 'Mach (sea level)', symbol: 'Ma', factor: 340.29 },
    ],
  },
  {
    id: 'volume',
    name: 'Volume',
    units: [
      { id: 'L', label: 'Liter', symbol: 'L', factor: 1 },
      { id: 'mL', label: 'Milliliter', symbol: 'mL', factor: 0.001 },
      { id: 'm3', label: 'Cubic Meter', symbol: 'm³', factor: 1000 },
      { id: 'gal', label: 'US Gallon', symbol: 'gal', factor: 3.785411784 },
      { id: 'floz', label: 'US Fluid Ounce', symbol: 'fl oz', factor: 0.02957352956 },
    ],
  },
  {
    id: 'data',
    name: 'Data',
    units: [
      { id: 'B', label: 'Byte', symbol: 'B', factor: 1 },
      { id: 'KB', label: 'Kilobyte (10³)', symbol: 'KB', factor: 1e3 },
      { id: 'MB', label: 'Megabyte (10⁶)', symbol: 'MB', factor: 1e6 },
      { id: 'GB', label: 'Gigabyte (10⁹)', symbol: 'GB', factor: 1e9 },
      { id: 'TB', label: 'Terabyte (10¹²)', symbol: 'TB', factor: 1e12 },
      { id: 'KiB', label: 'Kibibyte (2¹⁰)', symbol: 'KiB', factor: 1024 },
      { id: 'MiB', label: 'Mebibyte (2²⁰)', symbol: 'MiB', factor: 1048576 },
      { id: 'GiB', label: 'Gibibyte (2³⁰)', symbol: 'GiB', factor: 1073741824 },
    ],
  },
  {
    id: 'time',
    name: 'Time',
    units: [
      { id: 's', label: 'Second', symbol: 's', factor: 1 },
      { id: 'ms', label: 'Millisecond', symbol: 'ms', factor: 0.001 },
      { id: 'min', label: 'Minute', symbol: 'min', factor: 60 },
      { id: 'h', label: 'Hour', symbol: 'h', factor: 3600 },
      { id: 'd', label: 'Day', symbol: 'd', factor: 86400 },
      { id: 'wk', label: 'Week', symbol: 'wk', factor: 604800 },
      { id: 'yr', label: 'Year (365.25d)', symbol: 'yr', factor: 31557600 },
    ],
  },
  {
    id: 'angle',
    name: 'Angle',
    units: [
      { id: 'deg', label: 'Degree', symbol: '°', factor: Math.PI / 180 },
      { id: 'rad', label: 'Radian', symbol: 'rad', factor: 1 },
      { id: 'grad', label: 'Gradian', symbol: 'grad', factor: Math.PI / 200 },
      { id: 'rev', label: 'Revolution', symbol: 'rev', factor: Math.PI * 2 },
    ],
  },
];

function convertTemperature(value: number, fromId: string, toId: string): number {
  let kelvin = value;
  if (fromId === 'C') kelvin = value + 273.15;
  else if (fromId === 'F') kelvin = ((value - 32) * 5) / 9 + 273.15;
  else if (fromId === 'R') kelvin = (value * 5) / 9;

  if (toId === 'C') return kelvin - 273.15;
  if (toId === 'F') return ((kelvin - 273.15) * 9) / 5 + 32;
  if (toId === 'R') return (kelvin * 9) / 5;
  return kelvin;
}

export function convertUnit(
  categoryId: string,
  value: number,
  fromId: string,
  toId: string
): number {
  const cat = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) throw new Error('Unknown unit category');
  if (categoryId === 'temperature') return convertTemperature(value, fromId, toId);
  const from = cat.units.find((u) => u.id === fromId);
  const to = cat.units.find((u) => u.id === toId);
  if (!from?.factor || !to?.factor) throw new Error('Unknown unit');
  return (value * from.factor) / to.factor;
}
