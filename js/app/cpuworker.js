// 裏で動く CPU 1 人ぶん。画面を描く側から毎コマの状態を受け取り、少し先のコマの入力を返す
import './trial.js';
import {Cpu} from './ai.js';
import {Ahead} from './ahead.js';
let me = null, id = -1;
onmessage = ({data: d}) => { if (d.lv) { id = d.id; me = new Ahead(new Cpu(d.lv, d.seed), d.slot); return; } if (d.id === id && me) postMessage({id, ...me.next(d.state)}); };
postMessage({ready: true});
