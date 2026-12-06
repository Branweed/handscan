// Apex Receiving notes -> store preferences (shared.js parseRecv). Run: node recv.mjs
import { parseRecv } from '../shared.js';
const ex=[
"Farrah Pomeroy - 413-863-5670 Monday through Friday - 9am until 4pm - no restrictions",
"Scheduling: Nicole Looker - 508-813-5907 Receiving Hours: Tuesday-Thursday / Must Book through portal",
"Receiving hours: M-F 10am - 5pm Delivery Details - Who to call",
"⏰Intake Hours: Monday through Friday, 10:00am – 3:00pm 📞Order Fulfillment Contacts: Sean Terry: 607-434-4205",
"⏰Receiving Hours / Delivery Day(s): On what days(s) & during what time window(s) will you accept deliveries?): Monday - Friday 9am-4pm 📞Receiving Contact",
"Delivery Details - Receiving hours: 9am-4pm Who to call",
"📅Receiving Window: Tues thru Thurs 9am - 3pm ☎️Store Phone Store Phone: (413) 285-8115 🚚 Call Security 15 minutes before arrival",
"📅Delivery Window is 930am -2pm☎️Dylan Sayavong 401-450-5921",
"📆 Hard Delivery cut off time = 1:00pm. Delivery Window = 8am-1:00pm. All deliveries must be delivered and received by 1:00pm. ❗ HARD CUT OFFS ☎️ 15 minute prior",
"Preferred intake window: 11-1PM on Tuesdays or Thursdays but generally flexible",
"Receiving Hours: Monday-Wednesday Receiving Contact: Phil-603-494-1907 Delivery Instructions: Call 10 minutes",
"Receiving Hours: 10:30am- 4pm Store Phone: 413.213.5055",
"Receiving Hours: M-Th 10:00am-4pm; (Likes to avoid deliveries on Fridays)",
"📅Receiving Hours: Flexible || as of 9/21/26 - off season hours, delivery after 10 am ☎️Michael Drayer (603)-397-8727",
"📅Receiving Hours: Mon - Fri 10am - 3pm. ☎️ |GROTON|",
"📅Delivery Times: Tuesday-Friday 9am-4pm || ☎️ 15 minutes prior to arrival, call",
"🕑Receiving Hours Tuesday: 1pm - 4pm | Wednesday: 9am - 4pm | Thursday: 1pm - 4pm | Friday: 1pm - 4 pm",
"📅Receiving hours: Monday - Friday after 10am ☎️Who to call on Day of Delivery: Matt Barbaro 978-514-0638",
"📅 M- F 9AM -12:30 ☎️ Who to call on DOD: GARDNER: (978) 707-4204",
"Receiving Hours: Mondays and Wednesdays",
"Receiving Hours: Preferably 12-3 pm! Willing to work outside these hours!",
"📅 Mon - Wed + FRI : 10-5 any day ❗NO THURSDAY ❗☎️Maura Doyle 413-245-1332",
"📅Prefer Wednesday or Thursday between 10-4 ☎️Elliot Hough 📞774-836-4239",
"RECEIVING W or TH BEFORE NOON 📅No window provided☎️Nicole - 207-272-8465"];
const want=[`{"recvDays":[1,2,3,4,5],"winFrom":"09:00","winTo":"16:00"}`, `{"recvDays":[2,3,4],"appt":"Book in their portal"}`, `{"recvDays":[1,2,3,4,5],"winFrom":"10:00","winTo":"17:00"}`, `{"recvDays":[1,2,3,4,5],"winFrom":"10:00","winTo":"15:00"}`, `{"recvDays":[1,2,3,4,5],"winFrom":"09:00","winTo":"16:00"}`, `{"winFrom":"09:00","winTo":"16:00"}`, `{"recvDays":[2,3,4],"winFrom":"09:00","winTo":"15:00","callAhead":15}`, `{"winFrom":"09:30","winTo":"14:00"}`, `{"winFrom":"08:00","winTo":"13:00","callAhead":15}`, `{"recvDays":[2,4],"winFrom":"11:00","winTo":"13:00"}`, `{"recvDays":[1,2,3],"callAhead":10}`, `{"winFrom":"10:30","winTo":"16:00"}`, `{"recvDays":[1,2,3,4],"winFrom":"10:00","winTo":"16:00"}`, `{"winFrom":"10:00","winTo":""}`, `{"recvDays":[1,2,3,4,5],"winFrom":"10:00","winTo":"15:00"}`, `{"recvDays":[2,3,4,5],"winFrom":"09:00","winTo":"16:00","callAhead":15}`, `{"recvDays":[2,3,4,5],"winFrom":"13:00","winTo":"16:00"}`, `{"recvDays":[1,2,3,4,5],"winFrom":"10:00","winTo":""}`, `{"recvDays":[1,2,3,4,5],"winFrom":"09:00","winTo":"12:30"}`, `{"recvDays":[1,3]}`, `{"winFrom":"12:00","winTo":"15:00"}`, `{"recvDays":[1,2,3,5],"winFrom":"10:00","winTo":"17:00"}`, `{"recvDays":[3,4],"winFrom":"10:00","winTo":"16:00"}`, `{"winFrom":"","winTo":"12:00"}`];
// v58: location sections, breaks, month end, appointments, "M-Thurs", "No deliveries on Tues"
const T=['worcester','hudson','framingham','dudley','taunton','lynn','salem','fitchburg','brockton'];
const ex2=[["Receiving - Framingham RECEIVING W or TH BEFORE NOON ¦ Receiving - Worcester: anytime between 8am-2pm ¦ Receiving - Hudson: Receiving hrs 8am-6pm","hudson"],
["Fitchburg M-Th 8am-2:30pm no Fridays ¦ Brockton is M-F 8am-4pm","salem"],
["Fitchburg M-Th 8am-2:30pm no Fridays ¦ Brockton is M-F 8am-4pm","brockton"],
["Receiving - Dudley/Taunton/Lynn: DUDLEY Deliveries preferred Mon Wed, Thurs, Fri 9AM-4PM (No deliveries on Tues)","taunton"],
["Receiving hours: M-F 9am-12pm; M-F 1pm - 4pm (cannot arrive between 12pm-1pm)",""],
["Receiving Hours; M-Thurs 9:30am-5:30pm NO FRIDAYS",""],
["WE REQUIRE 48 HOUR NOTICE FOR ALL APPOINTMENTS We cannot accept any deliveries on the last two (2) days of the month. Monday, Wednesday, and Thursday, 10am-2pm",""]];
const want2=[`{"winFrom":"08:00","winTo":"18:00"}`,`{}`,`{"recvDays":[1,2,3,4,5],"winFrom":"08:00","winTo":"16:00"}`,`{"recvDays":[1,3,4,5],"winFrom":"09:00","winTo":"16:00"}`,`{"recvDays":[1,2,3,4,5],"winFrom":"09:00","winTo":"16:00","brkFrom":"12:00","brkTo":"13:00"}`,`{"recvDays":[1,2,3,4],"winFrom":"09:30","winTo":"17:30"}`,`{"recvDays":[1,3,4],"winFrom":"10:00","winTo":"14:00","noMonthEnd":2,"appt":"Appointment only · 48 h notice"}`];
ex2.forEach((e,i)=>{const g=JSON.stringify(parseRecv(e[0],e[1],T));if(g!==want2[i]){ex.push('x');console.log('FAIL2',i,g,'want',want2[i]);}});
let bad=0;ex.forEach((e,i)=>{if(e==='x'){bad++;return;}const g=JSON.stringify(parseRecv(e));if(g!==want[i]){bad++;console.log('FAIL',e.slice(0,50),g,'want',want[i]);}});console.log(bad?'FAIL':'PASS');
