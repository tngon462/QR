import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({
 resolve:{alias:{$:resolve(__dirname,'src')}},
 publicDir:false,
 build:{outDir:'pilot-dist',emptyOutDir:true, target:'es2022', license:true,
 lib:{entry:'src/tngon-designer.ts',name:'TngonNiimBlue',formats:['iife'],fileName:()=> 'niimblue-editor.js'}}
});
