import type { BlTemplate, Box, FieldRule } from './extract';

/** A fixed place on the first page (x0, y0, x1, y1 as shares of the page). */
const at = (box: Box): FieldRule => ({ box });

/**
 * The carriers' bills the office receives (calibrated on the Dec 2026 samples): how to know
 * each one, and where its fields sit when the usual labels are not enough. A template saved
 * from the settings screen takes the place of the one here with the same carrier.
 */
export const DEFAULT_TEMPLATES: BlTemplate[] = [
  {
    carrier: 'ONE',
    detect: ['OCEAN NETWORK EXPRESS'],
    fields: {
      mblNumber: {
        pattern: '^ONEY[A-Z0-9]{8,}$',
        box: [0.78, 0.082, 0.975, 0.1],
      },
      shipper: at([0.04, 0.075, 0.56, 0.089]),
      vesselName: at([0.035, 0.342, 0.3, 0.357]),
      loadingPort: at([0.3, 0.351, 0.565, 0.367]),
      dischargePort: at([0.035, 0.376, 0.3, 0.391]),
    },
  },
  {
    carrier: 'MSC',
    detect: ['MEDITERRANEAN SHIPPING COMPANY'],
    fields: {
      mblNumber: { pattern: '^MEDU[A-Z0-9]{6,}$' },
      consignee: at([0.03, 0.149, 0.35, 0.162]),
      dischargePort: at([0.36, 0.318, 0.62, 0.333]),
    },
  },
  { carrier: 'CMA CGM', detect: ['CMA CGM'] },
  {
    carrier: 'HAPAG-LLOYD',
    detect: ['HAPAG-LLOYD', 'HAPAG LLOYD'],
    fields: {
      mblNumber: { pattern: '^HLCU[A-Z0-9]{6,}$' },
      shipper: at([0.08, 0.037, 0.5, 0.051]),
      consignee: at([0.08, 0.242, 0.5, 0.257]),
      vesselName: at([0.08, 0.341, 0.4, 0.356]),
      voyageNo: at([0.4, 0.341, 0.52, 0.356]),
    },
  },
  {
    carrier: 'MAERSK',
    detect: ['MAERSK', 'MAEU'],
    fields: {
      mblNumber: { pattern: '^\\d{9}$' },
      consignee: at([0.03, 0.184, 0.5, 0.197]),
    },
  },
  {
    carrier: 'COSCO',
    detect: ['COSCO SHIPPING', 'COSCOSHIPPING'],
    fields: {
      mblNumber: { pattern: '^COSU\\d{8,}$' },
      consignee: at([0.07, 0.175, 0.5, 0.188]),
      dischargePort: at([0.07, 0.362, 0.166, 0.377]),
    },
  },
  {
    carrier: 'OOCL',
    detect: ['ORIENT OVERSEAS CONTAINER LINE'],
    fields: {
      mblNumber: { pattern: '^OOLU\\d{8,}$' },
      bookingNo: at([0.55, 0.073, 0.69, 0.088]),
      vesselName: at([0.08, 0.366, 0.34, 0.381]),
      loadingPort: at([0.345, 0.366, 0.55, 0.381]),
      dischargePort: at([0.08, 0.386, 0.34, 0.401]),
    },
  },
  {
    carrier: 'YANG MING',
    detect: ['YANG MING'],
    fields: {
      mblNumber: { pattern: '^YM[A-Z0-9]{8,}$' },
      consignee: at([0.04, 0.172, 0.5, 0.185]),
    },
  },
  {
    carrier: 'WAN HAI',
    detect: ['WAN HAI'],
    fields: {
      shipper: at([0.03, 0.074, 0.48, 0.088]),
      consignee: at([0.03, 0.165, 0.48, 0.179]),
      vesselName: at([0.03, 0.361, 0.3, 0.378]),
      voyageNo: at([0.3, 0.361, 0.45, 0.378]),
      loadingPort: at([0.03, 0.407, 0.36, 0.423]),
      dischargePort: at([0.03, 0.449, 0.36, 0.465]),
      // the gross weight bare in its column, its unit on the line below
      totalWeight: at([0.84, 0.5, 0.95, 0.519]),
    },
  },
  {
    carrier: 'PIL',
    detect: ['PACIFIC INTERNATIONAL LINES'],
    fields: {
      consignee: at([0.08, 0.165, 0.48, 0.181]),
      loadingPort: at([0.72, 0.204, 0.97, 0.219]),
      dischargePort: at([0.48, 0.24, 0.72, 0.256]),
    },
  },
  {
    carrier: 'ARKAS',
    detect: ['ARKAS LINE', 'ARKASLINE'],
    fields: {
      mblNumber: at([0.66, 0.055, 0.95, 0.078]),
      shipper: at([0.0, 0.055, 0.48, 0.074]),
      consignee: at([0.0, 0.135, 0.48, 0.15]),
      loadingPort: at([0.24, 0.322, 0.48, 0.342]),
      vesselName: at([0.0, 0.348, 0.24, 0.366]),
      voyageNo: at([0.24, 0.348, 0.48, 0.366]),
      dischargePort: at([0.0, 0.376, 0.24, 0.394]),
    },
  },
  {
    carrier: 'TURKON',
    detect: ['TURKON'],
    fields: {
      shipper: at([0.04, 0.067, 0.47, 0.081]),
      vesselName: at([0.48, 0.301, 0.75, 0.317]),
      loadingPort: at([0.75, 0.267, 0.97, 0.283]),
      dischargePort: at([0.75, 0.301, 0.97, 0.317]),
    },
  },
  {
    carrier: 'MEDKON',
    detect: ['MEDMR'],
    fields: {
      mblNumber: { pattern: '^MEDMR[A-Z0-9]{6,}$' },
      bookingNo: at([0.74, 0.102, 0.9, 0.116]),
      shipper: at([0.08, 0.085, 0.45, 0.099]),
      consignee: at([0.08, 0.162, 0.45, 0.176]),
      dischargePort: at([0.07, 0.443, 0.42, 0.458]),
    },
  },
  {
    carrier: 'MLH',
    detect: ['MLH EGYPT', 'MLTR'],
    fields: {
      mblNumber: { pattern: '^MLTR[A-Z0-9]{6,}$' },
      consignee: at([0.01, 0.242, 0.5, 0.257]),
    },
  },
  {
    carrier: 'MED EGYPT',
    detect: ['MILTK', 'MEDEGYPT'],
    fields: { mblNumber: { pattern: '^MILTK[A-Z0-9]{6,}$' } },
  },
  {
    carrier: 'TRANSMAR',
    detect: ['TRANSMAR'],
    fields: {
      mblNumber: at([0.67, 0.064, 0.86, 0.081]),
      shipper: at([0.12, 0.088, 0.56, 0.101]),
      consignee: at([0.12, 0.171, 0.56, 0.186]),
      vesselName: at([0.13, 0.352, 0.33, 0.367]),
      voyageNo: at([0.36, 0.352, 0.45, 0.369]),
      loadingPort: at([0.57, 0.352, 0.92, 0.367]),
      dischargePort: at([0.16, 0.379, 0.45, 0.394]),
    },
  },
  {
    carrier: 'SEA GLORY',
    detect: ['SEA GLORY', 'CULINES'],
    fields: {
      mblNumber: { pattern: '^CUL[A-Z0-9]{6,}$' },
      shipper: at([0.08, 0.05, 0.5, 0.064]),
    },
  },
  {
    carrier: 'EL FATTH',
    detect: ['ELITE SHIPPING'],
    fields: {
      vesselName: at([0.05, 0.34, 0.28, 0.355]),
      voyageNo: at([0.28, 0.34, 0.5, 0.355]),
      loadingPort: at([0.05, 0.363, 0.28, 0.378]),
      dischargePort: at([0.28, 0.363, 0.5, 0.378]),
    },
  },
  {
    carrier: 'B&G',
    detect: ['BORLINES', 'BORCHARD LINES'],
    fields: {
      mblNumber: at([0.76, 0.004, 0.96, 0.026]),
      shipper: at([0.07, 0.021, 0.5, 0.035]),
      vesselName: at([0.07, 0.312, 0.29, 0.33]),
      loadingPort: at([0.29, 0.312, 0.5, 0.33]),
      dischargePort: at([0.07, 0.342, 0.29, 0.362]),
    },
  },
  {
    carrier: 'KITA LOGISTICS',
    // its own heading is a picture: known by the way it numbers its bills («BL-No: SE.26.…»)
    detect: ['BL-NO: SE.'],
    fields: { shipper: at([0.06, 0.053, 0.42, 0.064]) },
  },
  {
    carrier: 'MCL',
    detect: ['MCL.S.E', 'MCLSE', 'MCL CONSOLIDATION'],
    fields: {
      mblNumber: at([0.72, 0.034, 0.95, 0.05]),
      shipper: at([0.04, 0.027, 0.5, 0.041]),
      consignee: at([0.04, 0.129, 0.5, 0.143]),
      loadingPort: at([0.04, 0.319, 0.29, 0.334]),
      vesselName: at([0.29, 0.319, 0.53, 0.334]),
      dischargePort: at([0.04, 0.342, 0.29, 0.357]),
      commodity: at([0.28, 0.394, 0.6, 0.408]),
    },
  },
  { carrier: 'EFS', detect: ['EFSEGYPT'] },
  {
    carrier: 'ALTUN',
    detect: ['ALTUN EGYPT', 'ALTUNLOJISTIK'],
    fields: {
      mblNumber: at([0.73, 0.054, 0.95, 0.08]),
      shipper: at([0.05, 0.054, 0.5, 0.072]),
      consignee: at([0.05, 0.139, 0.5, 0.157]),
      loadingPort: at([0.29, 0.304, 0.5, 0.33]),
      vesselName: at([0.05, 0.35, 0.3, 0.375]),
      dischargePort: at([0.05, 0.4, 0.29, 0.43]),
    },
  },
  {
    carrier: 'STAR CONCORD',
    detect: ['ISALY'],
    fields: {
      mblNumber: { pattern: '^ISALY[A-Z0-9]{5,}$' },
      shipper: at([0.03, 0.037, 0.5, 0.051]),
      consignee: at([0.03, 0.112, 0.5, 0.126]),
      vesselName: at([0.03, 0.289, 0.26, 0.304]),
      loadingPort: at([0.26, 0.289, 0.5, 0.304]),
      dischargePort: at([0.03, 0.317, 0.26, 0.333]),
    },
  },
  {
    carrier: 'UNIFREIGHT',
    detect: ['UNIFREIGHT', 'CORAL SHIP GLOBAL'],
    fields: {
      mblNumber: { box: [0.68, 0.082, 0.9, 0.099], pattern: '^\\d{3,10}$' },
      shipper: at([0.04, 0.101, 0.49, 0.115]),
      consignee: at([0.04, 0.27, 0.49, 0.285]),
      vesselName: at([0.04, 0.39, 0.245, 0.405]),
      loadingPort: at([0.245, 0.359, 0.5, 0.375]),
      dischargePort: at([0.245, 0.39, 0.5, 0.405]),
    },
  },
];
