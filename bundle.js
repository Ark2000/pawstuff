// node bundle.js file.js args...: runs a module that imports JSON files.
import {build} from 'esbuild'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const [,,file,...args]=process.argv,out=join(tmpdir(),'pawstuff-'+process.pid+'.mjs')
await build({entryPoints:[file],bundle:true,platform:'node',format:'esm',outfile:out,logLevel:'warning'})
process.argv=[process.argv[0],file,...args]
await import(pathToFileURL(out))
