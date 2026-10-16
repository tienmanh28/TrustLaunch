import {MAX_STORED_CURSOR_BYTES} from './storedCursor';

export const cursorHash = `0x${'aB'.repeat(32)}`;
export interface CursorCase {name: string; raw: string; block?: string}
const rawCursor = (token: string) => `{"block":${token},"hash":"${cursorHash}"}`;
export const cursorCases: CursorCase[] = [];
const number = (token: string, block?: string) => cursorCases.push({name: `number ${token.slice(0, 60)} (${token.length} chars)`, raw: rawCursor(token), block});
for (const token of ['0', '-0', '-0.0', '-0e4000', '0e' + '9'.repeat(3000)]) number(token, '0');
for (const token of ['1', '1.0', '1e0', '1E+00000000000000000000', '10e-1', '0.1e1', '1000e-3', '1.' + '0'.repeat(3000), '0.' + '0'.repeat(2998) + '1e2999']) number(token, '1');
for (const token of ['9007199254740991', '9007199254740991.000', '90071992547409910e-1']) number(token, '9007199254740991');
for (const token of ['1e-400', '-1e-400', '1e-324', '-1', '1.5', '1.0000000000000001', '0.99999999999999999', '9007199254740990.5', '9007199254740991.1', '9007199254740992', '9007199254740993', '100000000000000001', '1e400', '1e' + '9'.repeat(3000), '1e-' + '9'.repeat(3000), '0.' + '0'.repeat(2999) + '1']) number(token);
for (const token of ['+1', '.1', '01', '1.', '1e', '1e+', '-', '0x1', 'NaN', 'Infinity', '[]', '[1]', '{}', 'true', 'false', 'null', '']) number(token);
for (const [value, block] of [['0','0'], ['1','1'], ['0001','1'], ['0009007199254740991','9007199254740991'], ['',undefined], ['1e0',undefined], ['1.0',undefined], ['-0',undefined], ['-1',undefined], [' ',undefined], ['1\n',undefined], ['NaN',undefined], ['Infinity',undefined], ['9007199254740992',undefined], ['"block":1e-400',undefined], ['\\\", "block":1',undefined]] as const) {
  cursorCases.push({name: `string ${JSON.stringify(value)}`, raw: rawCursor(JSON.stringify(value)), block});
}
cursorCases.push(
  {name:'escaped digit string', raw:rawCursor('"\\u0031"'), block:'1'},
  {name:'reversed fields and JSON whitespace', raw:` \t{ "hash" : "${cursorHash}" ,\r\n "block" : 1.0 }\n`, block:'1'},
  {name:'escaped keys and hash', raw:`{"\\u0062lock":"\\u0031","ha\\u0073h":"\\u0030\\u0078${'aB'.repeat(32)}"}`, block:'1'},
  {name:'duplicate identical block', raw:`{"block":1,"block":1,"hash":"${cursorHash}"}`},
  {name:'duplicate invalid then valid', raw:`{"block":1e-400,"block":1,"hash":"${cursorHash}"}`},
  {name:'duplicate valid then invalid', raw:`{"block":1,"block":1e-400,"hash":"${cursorHash}"}`},
  {name:'duplicate escaped key alias', raw:`{"block":1,"b\\u006cock":1,"hash":"${cursorHash}"}`},
  {name:'duplicate hash', raw:`{"block":1,"hash":"${cursorHash}","hash":"${cursorHash}"}`},
  {name:'nested block only', raw:`{"nested":{"block":1},"hash":"${cursorHash}"}`},
  {name:'block is nested object', raw:rawCursor('{"block":1}')},
  {name:'nested extra field', raw:`{"block":1,"hash":"${cursorHash}","nested":{"block":0}}`},
  {name:'key contains block-looking JSON', raw:`{${JSON.stringify('"block":1')}:1,"hash":"${cursorHash}"}`},
  {name:'string contains block-looking JSON', raw:rawCursor(JSON.stringify('{"block":1}'))},
  {name:'malformed unicode escape', raw:rawCursor('"\\uZZZZ"')},
  {name:'unescaped control in string', raw:rawCursor('"1\n"')},
  {name:'trailing comma', raw:`{"block":1,"hash":"${cursorHash}",}`},
  {name:'extra trailing JSON', raw:rawCursor('1')+' null'},
  {name:'missing block', raw:`{"hash":"${cursorHash}"}`},
  {name:'missing hash', raw:'{"block":1}'},
  {name:'wrong hash type', raw:'{"block":1,"hash":1}'},
  {name:'wrong hash format', raw:'{"block":1,"hash":"0x12"}'},
  ...['', '{', 'null', '[]', '{}', 'false', '"block"'].map(raw=>({name:'invalid root '+JSON.stringify(raw),raw})),
  {name:'exact byte bound', raw:rawCursor('1')+' '.repeat(MAX_STORED_CURSOR_BYTES-rawCursor('1').length), block:'1'},
  {name:'over byte bound', raw:rawCursor('1')+' '.repeat(MAX_STORED_CURSOR_BYTES-rawCursor('1').length+1)},
  {name:'long string integer within bound', raw:rawCursor(JSON.stringify('0'.repeat(3000)+'1')), block:'1'},
  {name:'multibyte byte bound', raw:rawCursor(JSON.stringify('🌱'.repeat(1200)))},
  {name:'over-limit numeric token', raw:rawCursor('1.'+'0'.repeat(MAX_STORED_CURSOR_BYTES))},
);
