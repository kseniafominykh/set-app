'use strict';
const https=require('node:https');
const {isIPv4}=require('node:net');
const req=https.get('https://api.ipify.org',{family:4,timeout:10000},res=>{
 let body='';
 res.on('data',chunk=>{body+=chunk;if(body.length>128)req.destroy(new Error('Invalid response'));});
 res.on('end',()=>{const ip=body.trim();if(res.statusCode!==200||!isIPv4(ip)){console.error('IPv4 lookup failed');process.exitCode=1;return;}console.log('Outbound IPv4: '+ip);});
});
req.on('timeout',()=>req.destroy(new Error('Timeout')));
req.on('error',e=>{console.error('IPv4 lookup failed: '+(e.code||e.message));process.exitCode=1;});
