/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { currentTheme, setTheme } from '../chrome.js';
import { S } from '../context.js';
import { toggleFocused } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';

function act0(act, a, e){ setTheme(currentTheme()==='dark'?'light':'dark'); render(); return; }
function act1(act, a, e){
    var no=act.dataset.no, added=toggleFocused(no);
    render();
    if(added){ S.stampQueue=no; toast('Added to your draft plan.'); }
    else toast('Removed from your draft plan.');
    return;
   }
function act2(act, a, e){
    var url=location.origin+location.pathname+'#plate:'+act.dataset.no;
    if(navigator.clipboard) navigator.clipboard.writeText(url).then(function(){toast('Link copied.');});
    else toast(url);
    return;
   }

export const actions = {
 "theme": act0,
 "toggleplan": act1,
 "share": act2
};
