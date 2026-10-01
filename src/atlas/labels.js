export var Q_META={
 what:{label:'What you train',range:'001\u2013099',holds:'Capacities: strength, aerobic, mobility, balance, stress regulation'},
 how:{label:'How you train',range:'100\u2013199',holds:'Methods, tools, intensity'},
 why:{label:'Why you train',range:'200\u2013249',holds:'Goals'},
 where:{label:'Where it comes from',range:'250\u2013399',holds:'Traditions'}
};
export var CAT_LABEL={
 physical:'Physical',cognitive:'Cognitive',emotional:'Emotional',social:'Social',creative:'Creative',energy:'Energy systems',
 programming:'Programming',modality:'Equipment and tools',intensity:'Intensity',
 goal:'Goals'
};
/* Traditions (21) are one flat category in the data; grouped here for display only, same real entries. */
export var TRAD_GROUP={
 'Powerlifting':'Strength sports','Olympic weightlifting':'Strength sports','Bodybuilding':'Strength sports','Strongman':'Strength sports',
 'CrossFit':'Mixed and functional','HYROX and hybrid racing':'Mixed and functional',
 'Calisthenics':'Bodyweight and gymnastic','Gymnastics strength training':'Bodyweight and gymnastic','GMB and Animal Flow':'Bodyweight and gymnastic',
 'Movement Culture (Ido Portal)':'Movement and mind-body','MovNat':'Movement and mind-body','Yoga':'Movement and mind-body','Pilates':'Movement and mind-body','Original Strength':'Movement and mind-body',
 'Hardstyle kettlebell':'Kettlebell','Kettlebell sport (Girevoy)':'Kettlebell',
 'Endurance sport':'Endurance and outdoor','Rucking':'Endurance and outdoor','Climbing and bouldering':'Endurance and outdoor',
 'Martial arts':'Combat and expressive','Parkour, capoeira, and dance':'Combat and expressive'
};
export function catLabel(p){ return p.group==='where'?TRAD_GROUP[p.name]:CAT_LABEL[p.cat]; }
export var TIER_TO_WORD={4:'Strong evidence',3:'Moderate evidence',2:'Emerging evidence',1:'Anecdotal evidence',5:'Very strong evidence'};
/* "What would change it" is not in the source catalog (only a rating and a rationale exist).
   These are honest, tier-based starting drafts, flagged for a qualified human review before launch,
   exactly as Product.md requires for evidence content generally. */
export var CHANGE_IT={
 4:'More long-term, real-world trials would sharpen this further, but the core finding is already well replicated.',
 3:'A larger trial that runs a year or more, directly on this outcome rather than a related marker.',
 2:'The first few well-controlled trials aimed squarely at this, rather than related or indirect findings.'
};
