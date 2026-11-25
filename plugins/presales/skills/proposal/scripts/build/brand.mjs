// Code Engine Studio brand for proposals: palette, fonts and logo from the
// repo's scripts/ces-brand/ and logo/ folders.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repo = (rel) => fileURLToPath(new URL(`../../../../../${rel}`, import.meta.url));
const b64 = (path) => readFileSync(path).toString('base64');

export const COLORS = { accent: 'F15927', ink: '273043', soft: 'FDF0EB', bg: 'FDFFFC', line: '9AA3B2', muted: '5D6577', rule: 'D9DDE3' };
export const FIRM = 'Code Engine Studio';
export const FONT_DIR = repo('scripts/ces-brand/fonts');
export const LOGO = repo('logo/CodeEngine_Orange.png');
export const TTF = {
  roboto: `${FONT_DIR}/Roboto-Regular.ttf`, robotoBold: `${FONT_DIR}/Roboto-Bold.ttf`,
  libre: `${FONT_DIR}/LibreBaskerville-Regular.ttf`, libreBold: `${FONT_DIR}/LibreBaskerville-Bold.ttf`,
};

export const fontCss = () => `@font-face{font-family:'Roboto';font-weight:400;src:url(data:font/woff2;base64,${b64(`${FONT_DIR}/roboto-400.woff2`)}) format('woff2')}`
  + `@font-face{font-family:'Roboto';font-weight:700;src:url(data:font/ttf;base64,${b64(TTF.robotoBold)}) format('truetype')}`
  + `@font-face{font-family:'Libre Baskerville';font-weight:400;src:url(data:font/woff2;base64,${b64(`${FONT_DIR}/libre-baskerville-400.woff2`)}) format('woff2')}`;

export const logoDataUri = () => `data:image/png;base64,${b64(LOGO)}`;

// Light diagram theme for mermaid, as in the proposals sent so far: white
// boxes, ink lines and text, CES orange only for emphasis, thick lines.
export const MERMAID_THEME = {
  vars: {
    fontFamily: "'Roboto', system-ui, sans-serif", fontSize: '16px', background: '#FFFFFF',
    primaryColor: '#FFFFFF', primaryBorderColor: '#273043', primaryTextColor: '#273043', mainBkg: '#FFFFFF', nodeBorder: '#273043', textColor: '#273043',
    secondaryColor: '#FDF0EB', secondaryBorderColor: '#F15927', secondaryTextColor: '#273043',
    tertiaryColor: '#F5F6F8', tertiaryBorderColor: '#9AA3B2', tertiaryTextColor: '#273043',
    lineColor: '#273043', edgeLabelBackground: '#FFFFFF', clusterBkg: '#F7F8FA', clusterBorder: '#9AA3B2', titleColor: '#273043',
    noteBkgColor: '#FDF0EB', noteBorderColor: '#F15927', noteTextColor: '#273043',
    actorBkg: '#FFFFFF', actorBorder: '#273043', actorTextColor: '#273043', actorLineColor: '#9AA3B2', signalColor: '#273043', signalTextColor: '#273043',
    labelBoxBkgColor: '#FFFFFF', labelBoxBorderColor: '#273043', labelTextColor: '#273043', loopTextColor: '#273043', activationBkgColor: '#F5F6F8',
    sequenceNumberColor: '#FFFFFF',
  },
  css: '.flowchart-link,.edgePath .path{stroke-width:2.2px!important} .node rect,.node polygon,.node circle{stroke-width:1.8px!important}'
    + ' .messageLine0,.messageLine1{stroke-width:2.2px!important;stroke:#273043!important}'
    + ' #arrowhead path,.arrowheadPath{fill:#273043!important;stroke:#273043!important}'
    + ' .sequenceNumber{fill:#fff!important;font-weight:700} circle[id$="sequencenumber"]{fill:#F15927!important;stroke:#F15927!important}'
    + ' .actor{stroke-width:1.8px!important} .messageText{font-size:16px!important;fill:#273043!important} text.actor>tspan{font-weight:700}',
};
