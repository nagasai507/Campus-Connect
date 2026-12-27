'use strict';
process.env.DEMO_MODE='true';
process.env.NODE_ENV='development';
process.env.HOST='127.0.0.1';
const {spawn}=require('node:child_process');
const child=spawn(process.execPath,['server.js'],{stdio:'inherit',env:process.env});
child.on('exit',code=>{process.exitCode=code??1;});process.on('SIGINT',()=>child.kill('SIGINT'));process.on('SIGTERM',()=>child.kill('SIGTERM'));
