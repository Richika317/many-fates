// テスト用: ブラウザの importmap と同じく 'three' を ./lib/three.js に向ける
import {register} from 'node:module';
register('./three-loader.mjs', import.meta.url);
