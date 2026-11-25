// Colours and group frames for the architecture figures (style B): nested
// frames by infrastructure, one coloured tile per service, thick ink arrows on
// a light background. CES palette for ink, accent and panels.
export const INK = '#273043';
export const GREY = '#5d6577';
export const LINE = '#9AA3B2';
export const PANEL = '#F7F8FA';

// The largest a figure is printed in the Word file and the PDF (px at 96 dpi).
export const PAGE = { w: 678, h: 800 };

// Arrows sized for the scale the figure is printed at, so a large figure
// shrunk onto the page still shows a thick line and a clear head.
export function arrowSize(width, height) {
  const k = Math.min(1, PAGE.w / width, PAGE.h / height);
  return { stroke: +Math.max(2.4, 1.4 / k).toFixed(2), head: Math.ceil(Math.max(13, 9 / k)) };
}

// Tile colour per service family, so a family reads the same in every figure.
export const FAMILY = {
  compute: '#E8590C', db: '#3B48CC', storage: '#2F8F3A', net: '#7B3FE4', ops: '#D6336C',
  ai: '#0892A5', msg: '#5d6577', dev: '#273043', user: null,
};

// Neutral frames: any cloud but AWS, or no cloud at all. Lucide badge icons.
const NEUTRAL = {
  country: { color: '#1F7A3A', icon: 'map-pin', dashed: true },
  cloud: { color: INK, icon: 'cloud' },
  account: { color: INK, icon: 'building-2' },
  region: { color: '#0892A5', icon: 'flag', dashed: true },
  network: { color: '#7B3FE4', icon: 'lock' },
  zone: { color: '#0892A5', dashed: true, fill: '#F3FAFB' },
  subnet: { color: '#7B3FE4', dashed: true, fill: '#F8F5FE' },
  server: { color: '#E8590C', icon: 'server', fill: '#FFFFFF' },
  device: { color: INK, icon: 'monitor', fill: '#FFFFFF' },
  site: { color: GREY, icon: 'building', dashed: true },
  external: { color: LINE, icon: 'globe', dashed: true, fill: PANEL },
  panel: { color: LINE, icon: 'layers', fill: PANEL },
  // No frame at all: only arranges its children (a column of users).
  plain: { color: LINE },
};

// AWS frames follow the AWS Architecture Icons group conventions (colour,
// dash and corner icon). Kinds with no AWS meaning keep the neutral frame.
const AWS = {
  ...NEUTRAL,
  cloud: { color: '#232F3E', awsIcon: 'AWSCloudlogo' },
  account: { color: '#E7157B', awsIcon: 'AWSAccount' },
  region: { color: '#00A4A6', awsIcon: 'Region', dashed: true },
  zone: { color: '#00A4A6', dashed: true },
  network: { color: '#8C4FFF', awsIcon: 'VirtualprivatecloudVPC' },
  subnet: { color: '#00A4A6', awsIcon: 'Privatesubnet', fill: '#E6F6F7' },
  'public-subnet': { color: '#7AA116', awsIcon: 'Publicsubnet', fill: '#F2F6E8' },
  server: { color: '#ED7100', awsIcon: 'EC2instancecontents', fill: '#FFFFFF' },
  autoscaling: { color: '#ED7100', awsIcon: 'AutoScalinggroup', dashed: true },
  datacenter: { color: '#7D8998', awsIcon: 'Corporatedatacenter' },
};

export const GROUP_KINDS = { neutral: NEUTRAL, aws: AWS };

export const groupStyle = (kind, icons) => GROUP_KINDS[icons][kind];
