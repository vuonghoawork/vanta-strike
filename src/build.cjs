const fs=require('fs'),esbuild=require('esbuild')
let code=esbuild.buildSync({entryPoints:['game.js'],bundle:true,minify:true,write:false,format:'iife'}).outputFiles[0].text
fs.writeFileSync('../VantaStrike.html',fs.readFileSync('shell.html','utf8').replace('/*GAME*/',()=>code))
esbuild.buildSync({entryPoints:['server.cjs'],platform:'node',bundle:true,minify:true,outfile:'../LAN.cjs',external:['bufferutil','utf-8-validate']})
