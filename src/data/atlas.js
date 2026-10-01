import GOAL_FOCUS_DATA from '../../data/atlas/goal-focus.json';
import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';
import PLATES_DATA from '../../data/atlas/plates.json';

/* ===== Data ===== */
export var PLATES=PLATES_DATA;
export var GOAL_FOCUS=GOAL_FOCUS_DATA;
export var GOAL_HOW=GOAL_HOW_DATA;
export var byNo={};
export var byName={};
PLATES.forEach(function(p){byNo[p.no]=p;});
PLATES.forEach(function(p){byName[p.name]=p;});
