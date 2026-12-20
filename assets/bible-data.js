/* Full Bible texts live in bible/CUV/*.js and bible/WEB/*.js (66 books each,
loaded lazily per book, runtime-cached by the service worker — NOT precached,
so the first screen stays light).
CUV = 和合本 1919 繁體全文 (public domain, CrossWire SWORD ChiUn; NOT 新標點和合本/和修).
WEB = World English Bible full text (dedicated to public domain by eBible.org;
name is a trademark of eBible.org, used only to identify the translation, wording unmodified).
DEMO below is only an offline fallback excerpt set if a book file cannot load.
See docs/授權來源.md */
(function (root, factory) {
if (typeof module === 'object' && module.exports) module.exports = factory();
else root.WLBible = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var DEMO = {
CUV: {
'GEN 1': {1:'起初，神創造天地。',2:'地是空虛混沌，淵面黑暗；神的靈運行在水面上。',3:'神說：「要有光」，就有了光。',4:'神看光是好的，就把光暗分開了。',5:'神稱光為「晝」，稱暗為「夜」。有晚上，有早晨，這是頭一日。'},
'PSA 23': {1:'耶和華是我的牧者，我必不至缺乏。',2:'他使我躺臥在青草地上，領我在可安歇的水邊。',3:'他使我的靈魂甦醒，為自己的名引導我走義路。',4:'我雖然行過死蔭的幽谷，也不怕遭害，因為你與我同在；你的杖，你的竿，都安慰我。',5:'在我敵人面前，你為我擺設筵席；你用油膏了我的頭，使我的福杯滿溢。',6:'我一生一世必有恩惠慈愛隨著我；我且要住在耶和華的殿中，直到永遠。'},
'PSA 46': {1:'神是我們的避難所，是我們的力量，是我們在患難中隨時的幫助。'},
'ISA 40': {31:'但那等候耶和華的必從新得力。他們必如鷹展翅上騰；他們奔跑卻不困倦，行走卻不疲乏。'},
'JER 29': {11:'耶和華說：我知道我向你們所懷的意念是賜平安的意念，不是降災禍的意念，要叫你們末後有指望。'},
'MAT 11': {28:'凡勞苦擔重擔的人可以到我這裏來，我就使你們得安息。'},
'JHN 1': {1:'太初有道，道與神同在，道就是神。',2:'這道太初與神同在。',3:'萬物是藉著他造的；凡被造的，沒有一樣不是藉著他造的。',4:'生命在他裏頭，這生命就是人的光。',5:'光照在黑暗裏，黑暗卻不接受光。'},
'JHN 3': {16:'神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。',17:'因為神差他的兒子降世，不是要定世人的罪，乃是要叫世人因他得救。',18:'信他的人，不被定罪；不信的人，罪已經定了，因為他不信神獨生子的名。'},
'ROM 8': {28:'我們曉得萬事都互相效力，叫愛神的人得益處，就是按他旨意被召的人。'},
'1CO 13': {4:'愛是恆久忍耐，又有恩慈；愛是不嫉妒；愛是不自誇，不張狂，',5:'不做害羞的事，不求自己的益處，不輕易發怒，不計算人的惡，',6:'不喜歡不義，只喜歡真理；',7:'凡事包容，凡事相信，凡事盼望，凡事忍耐。'},
'PHP 4': {6:'應當一無罣慮，只要凡事藉著禱告、祈求，和感謝，將你們所要的告訴神。',7:'神所賜、出人意外的平安必在基督耶穌裏保守你們的心懷意念。',13:'我靠著那加給我力量的，凡事都能做。'},
'JOS 1': {9:'我豈沒有吩咐你嗎？你當剛強壯膽！不要懼怕，也不要驚惶；因為你無論往哪裏去，耶和華你的神必與你同在。'}
},
WEB: {
'GEN 1': {1:'In the beginning, God created the heavens and the earth.',2:'The earth was formless and empty. Darkness was on the surface of the deep. God’s Spirit was hovering over the surface of the waters.',3:'God said, “Let there be light,” and there was light.',4:'God saw the light, and saw that it was good. God divided the light from the darkness.',5:'God called the light “day”, and the darkness he called “night”. There was evening and there was morning, the first day.'},
'PSA 23': {1:'Yahweh is my shepherd; I shall lack nothing.',2:'He makes me lie down in green pastures. He leads me beside still waters.',3:'He restores my soul. He guides me in the paths of righteousness for his name’s sake.',4:'Even though I walk through the valley of the shadow of death, I will fear no evil, for you are with me. Your rod and your staff, they comfort me.',5:'You prepare a table before me in the presence of my enemies. You anoint my head with oil. My cup runs over.',6:'Surely goodness and loving kindness shall follow me all the days of my life, and I will dwell in Yahweh’s house forever.'},
'PSA 46': {1:'God is our refuge and strength, a very present help in trouble.'},
'ISA 40': {31:'But those who wait for Yahweh will renew their strength. They will mount up with wings like eagles. They will run, and not be weary. They will walk, and not faint.'},
'JER 29': {11:'For I know the thoughts that I think toward you, says Yahweh, thoughts of peace, and not of evil, to give you hope and a future.'},
'MAT 11': {28:'Come to me, all you who labor and are heavily burdened, and I will give you rest.'},
'JHN 1': {1:'In the beginning was the Word, and the Word was with God, and the Word was God.',2:'The same was in the beginning with God.',3:'All things were made through him. Without him, nothing was made that has been made.',4:'In him was life, and the life was the light of men.',5:'The light shines in the darkness, and the darkness hasn’t overcome it.'},
'JHN 3': {16:'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.',17:'For God didn’t send his Son into the world to judge the world, but that the world should be saved through him.',18:'He who believes in him is not judged. He who doesn’t believe has been judged already, because he has not believed in the name of the one and only Son of God.'},
'ROM 8': {28:'We know that all things work together for good for those who love God, to those who are called according to his purpose.'},
'1CO 13': {4:'Love is patient and is kind. Love doesn’t envy. Love doesn’t brag, is not proud,',5:'doesn’t behave itself inappropriately, doesn’t seek its own way, is not provoked, takes no account of evil;',6:'doesn’t rejoice in unrighteousness, but rejoices with the truth;',7:'bears all things, believes all things, hopes all things, endures all things.'},
'PHP 4': {6:'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.',7:'And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.',13:'I can do all things through Christ, who strengthens me.'},
'JOS 1': {9:'Haven’t I commanded you? Be strong and courageous. Don’t be afraid. Don’t be dismayed, for Yahweh your God is with you wherever you go.'}
}
};
var TRANSLATIONS = [
{id:'CUV', labelZh:'和合本 1919 繁體（全文）', labelEn:'Chinese Union Version 1919 Traditional (full text)'},
{id:'WEB', labelZh:'World English Bible（全文）', labelEn:'World English Bible (full text)'},
{id:'IMPORTED', labelZh:'教會匯入文本', labelEn:'Church-imported text'}
];
return { DEMO: DEMO, TRANSLATIONS: TRANSLATIONS };
});
