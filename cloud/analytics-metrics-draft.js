'use strict';
// Draft internal read-only service. Never expose without separate admin authorization.
// Requires analytics schema review and migration. No collection is enabled.
async function metrics(db,asOf){
 if(typeof asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf)throw new Error('invalid_date');
 const r=await db.query(`WITH cutoff AS (SELECT ($1::date::timestamp AT TIME ZONE 'UTC') AS t),
 cohorts AS (SELECT account_id,(occurred_at AT TIME ZONE 'UTC')::date AS day,occurred_at FROM set_app.product_events,cutoff WHERE event_name='account_registered' AND occurred_at<t),
 activity AS (SELECT account_id,event_name,occurred_at,(occurred_at AT TIME ZONE 'UTC')::date AS day FROM set_app.product_events,cutoff WHERE occurred_at<t)
 SELECT
 (SELECT count(*)::text FROM cohorts WHERE day >= $1::date-30) AS registrations_30d,
 (SELECT count(DISTINCT account_id)::text FROM activity WHERE event_name='active_day' AND day >= $1::date-7) AS wau,
 (SELECT count(*)::text FROM activity WHERE event_name='project_created' AND day >= $1::date-30) AS projects_30d,
 (SELECT count(*)::text FROM cohorts c WHERE c.day >= $1::date-30 AND c.day < $1::date-7) AS eligible_d7,
 (SELECT count(*)::text FROM cohorts c WHERE c.day >= $1::date-30 AND c.day < $1::date-7 AND EXISTS(SELECT 1 FROM activity a WHERE a.account_id=c.account_id AND a.event_name='active_day' AND a.day=c.day+7)) AS returned_d7,
 (SELECT count(*)::text FROM cohorts c,cutoff WHERE c.day >= $1::date-30 AND c.occurred_at + interval '7 days' <= t) AS eligible_activation,
 (SELECT count(*)::text FROM cohorts c,cutoff WHERE c.day >= $1::date-30 AND c.occurred_at + interval '7 days' <= t AND EXISTS(SELECT 1 FROM activity a WHERE a.account_id=c.account_id AND a.event_name IN ('project_created','invitation_accepted') AND a.occurred_at>=c.occurred_at AND a.occurred_at<c.occurred_at+interval '7 days')) AS activated
 `,[asOf]);
 return {asOf,timezone:'UTC',...r.rows[0],billing:null};
}
module.exports={metrics};
