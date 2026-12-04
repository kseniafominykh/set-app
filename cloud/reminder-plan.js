'use strict';
// Pure planner. Does not send notifications or establish project access.
// startsAt must be a validated absolute timestamp from the authoritative event.
function planReminders({startsAt,now,dayBefore=true,twoHoursBefore=true}){
 if(typeof startsAt!=='string'||typeof now!=='string'||!startsAt.endsWith('Z')||!now.endsWith('Z'))throw new Error('invalid_time');
 const start=Date.parse(startsAt),current=Date.parse(now);
 if(!Number.isFinite(start)||!Number.isFinite(current))throw new Error('invalid_time');
 return [[1440,dayBefore],[120,twoHoursBefore]].filter(([minutes,enabled])=>enabled===true&&start-minutes*60000>current).map(([offsetMinutes])=>({offsetMinutes,dueAt:new Date(start-offsetMinutes*60000).toISOString()}));
}
module.exports={planReminders};
