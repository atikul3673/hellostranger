'use strict';
/* HelloStranger frontend - original code. No sign-up. Relay-only chat.
   TURN: for some mobile networks WebRTC needs a TURN server.
   Fill TURN_URL / TURN_USERNAME / TURN_CREDENTIAL after creating a free
   TURN account (see README_BN.md). STUN alone works on most networks. */
const TURN = { urls: '', username: '', credential: '' }; // <-- free TURN placeholder
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
if (TURN.urls) ICE_SERVERS.push(TURN);

const $ = id => document.getElementById(id);
const COUNTRIES = [['BD','Bangladesh'],['IN','India'],['PK','Pakistan'],['NP','Nepal'],['LK','Sri Lanka'],['EG','Egypt'],['SA','Saudi Arabia'],['AE','UAE'],['QA','Qatar'],['KW','Kuwait'],['MY','Malaysia'],['ID','Indonesia'],['PH','Philippines'],['TH','Thailand'],['VN','Vietnam'],['CN','China'],['JP','Japan'],['KR','South Korea'],['TR','Türkiye'],['GB','United Kingdom'],['US','United States'],['CA','Canada'],['AU','Australia'],['DE','Germany'],['FR','France'],['ES','Spain'],['IT','Italy'],['BR','Brazil'],['MX','Mexico'],['NG','Nigeria'],['ZA','South Africa'],['KE','Kenya'],['RU','Russia'],['UA','Ukraine'],['PL','Poland'],['NL','Netherlands'],['SE','Sweden'],['NO','Norway'],['CH','Switzerland'],['SG','Singapore']];
const flag = cc => /^[A-Z]{2}$/.test(cc || '') ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : '🌍';
const countryName = cc => (COUNTRIES.find(c => c[0] === cc) || [cc, cc || 'Somewhere'])[1];

const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('hs_' + k)); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hs_' + k, JSON.stringify(v)); } catch {} }
};
let settings = Object.assign({ meet: 'anyone', showCountry: true, saveHistory: true, sounds: true, darkMode: true, country: 'BD', nickname: '', district: '', upazila: '', lang: '', mode: 'text', scope: 'world', interests: [], campus: false, program: '', department: '', mood: '', speed: false, translate: true }, store.get('settings', {}));
/* ---------- language: বাংলা / English ---------- */
const I18N = {
en:{tabChat:'💬 Chat',tabFriends:'👥 Friends',tabHistory:'🕘 History',tabSettings:'⚙️ Settings',h1:'Two people. One hello.',lead:'Press start and you are talking to someone new, anywhere in the world. No account, no profile, and your messages are never stored on our server.',p1:'✍️ Text first, no sign-up',p2:'📞 Audio / video call only if both of you agree',p3:'🎮 Games inside the chat',p4:'⏭️ Skip whenever you like',nickname:'Your nickname (optional)',country:'Your country (if not detected)',whoChat:'Who do you want to chat with? (optional)',upazila:'Upazila (optional)',areaNote:'By default you chat with anyone in the whole world. Pick a district/upazila and we look for nearby people first; if none is found, after a short wait we match you with anyone. Your district/upazila is shown to the other person only if you pick it.',agePre:'I am 18+ and I agree to all the ',ageRules:'rules',agePost:'',ageHint:'👆 Tick here first, then press Start',start:'▶ Start chatting',warn:'Adults only (18+). Never share your phone number, address, passwords or money details with a stranger.',faq:'Questions',notStored:'🔒 Not stored on server',typing:'Stranger is typing…',invitePlay:'Invite them to play',skip:'Skip',say:'Say something…',friends:'Friends',friendsNote:'People you both chose to keep in touch with. Saved only in this browser — no account needed.',history:'History',historyNote:'Your recent chats in this browser (7 days). Never on our server.',clearHistory:'Clear history',settings:'Chat settings',settingsNote:'Who you meet and your country count from your next chat. This one stays as it is.',whoMeet:'Who you meet',showCountry:'Show my country',showCountryNote:'People you meet see your country, never more.',passport:'Passport',saveHistory:'Save chats in History',saveHistoryNote:'Your chats stay in this browser for 7 days, never on our servers.',device:'This device',sounds:'Sounds',soundsNote:'A chime when someone is found or writes.',dark:'Dark mode',darkNote:'Light text on a dark page.',backChat:'💬 Back to the chat',footer:'HelloStranger — be kind, stay safe. Adults only (18+).',mute:'🎙️ Mute',unmute:'🔇 Unmute',camOff:'📷 Camera off',camOn:'📷 Camera on',endCall:'End call',wholeWorld:'🌍 Whole world / সারা বিশ্ব (default)',anyUpazila:'Any upazila / সব উপজেলা',anyone:'Anyone, anywhere',only:'only',finding:'Finding someone…',waiting:'Waiting for a stranger…',looking:'Looking for a stranger… If nobody is online yet, stay a moment or invite a friend with the share button ↗',matched:'You are chatting with {where}. Say hi!\nBe kind, and keep personal details to yourself.\nMessages are relayed only and never saved on our server.',left:'Stranger left',leftMsg:'The stranger left. Press Skip to meet someone new.',reported:'Reported. You will not be matched with them again. Press Skip for someone new.',blocked:'Blocked. You will not be matched with them again. Press Skip for someone new.',keepSent:'🤝 Keep-in-touch sent. If they agree too, they will be saved in Friends.',keepTheirs:'🤝 They want to keep in touch. Tap 🤝 if you agree too.',keepBoth:'🤝 You both chose Keep in touch. Saved in Friends (this browser only).',accept:'Accept',decline:'Decline',cancel:'Cancel',report:'Report',blockOnly:'Block only',reportQ:'Report this person?<br>You will not be matched with them again.',gameInvite:'🎮 They invited you to play <b>{game}</b>.',gameDeclined:'They declined the game.',gameEnded:'Game ended.',gameStarted:'🎮 {game} started.',invited:'🎮 Invited them to play {game}…',waitMatch:'Wait until you are matched with someone.',callReq:'{kind} call request.<br>Only accept if you want to talk.',audio:'📞 Audio',video:'🎥 Video',callRequested:'{kind} call requested. Waiting for them to accept…',callDeclined:'Call declined. You can keep chatting.',callEnded:'Call ended. Back to chat.',noMedia:'Camera/microphone permission was not given, so the call cannot start.',connecting:'{kind} call connecting…',connected:'{kind} call connected',connLost:'Connection lost. Press Skip to try again.',couldNot:'Could not connect. Check your internet and press Skip.',ageAlert:'Please confirm you are 18 or older.',linkCopied:'Link copied. Send it to a friend!',online:'online',onlineNow:'Online',somewhere:'🌍 Somewhere',passportCount:'Countries you have met: {n}',noFriends:'No friends yet. Chat with someone and both tap 🤝.',noHistory:'No saved chats yet.',quitGame:'Quit game',yourTurn:'Your turn',theirTurn:'Their turn',youAre:'You are',pickOne:'Pick one',chooseOne:'Choose one',waitingThem:'Waiting for them…',draw:'draw!',youWin:'You win! 🎉',theyWin:'They win.',matchedChoice:'🎮 You matched! Same choice.',diffChoice:'🎮 Different choices — ask them why!',aiNotice:'No human found yet, so your AI friend Maya 🤖 has come to chat. When a human arrives, we will tell you.',aiSub:'🤖 AI friend — not a human · Not stored on server',aiTyping:'Maya 🤖 is typing…',campusFallbackNotice:'🎓 Nobody from Sreepur Government College is here right now. In {n}s your connection will be transferred — someone from outside, from the wider world, would love to talk with you.',campusStayBtn:'Stay waiting in campus',translateToggle:'Auto-translate Bangla ⇄ English',blockListTitle:'🚫 Block list',blockListNote:'People you blocked will not be matched with you again. Saved only in this browser.',blockListEmpty:'No one is blocked yet.',unblock:'Unblock',blockedOn:'Blocked {date}',maintenanceDefault:'🛠️ Maintenance is going on. Please try again a little later.',restrictedReports:'⛔ Several people reported you, so chatting is temporarily restricted for about {n} minute(s). Please be respectful.',restrictedAdmin:'⛔ The admin has temporarily restricted your chatting for about {n} minute(s).',restrictedLink:'⛔ Repeated link attempts — chatting is temporarily restricted for about {n} minute(s).',unrestricted:'✅ Your restriction has been lifted. You can chat again.',adminEnded:'This chat was ended by the admin.',adminDisconnected:'You were disconnected by the admin.',groupCleared:'🧹 Group messages were cleared by the admin.',linkBlocked:'🛡️ For safety, links cannot be sent here. Please do not send links. Repeated attempts may temporarily restrict your access.',linkRestricted:'⛔ Too many link attempts — sending messages is temporarily restricted for about {n} minute(s). Please chat without links.',campusTransferred:'🌍 Your connection is being transferred — someone from outside would love to talk with you. (Nobody from Sreepur Government College was available, so this is not a campus student.)',campusFallbackMatched:'{flag} {country} — your connection has been transferred. A person from {country} would love to talk with you. Say hello! 👋',campusTransferredBd:'🇧🇩 Bangladesh — your connection is being transferred to someone elsewhere in Bangladesh who would love to talk with you. (Nobody from Sreepur Government College was available, so this is not a campus student.)',campusStaying:'🎓 Okay — staying in campus only. We will keep waiting for a Sreepur Government College student.',humanArrived:'🎉 A human has arrived! Connecting you in {n}s…',stayWithAi:'Stay with AI',aiTitle:'Maya 🤖 AI Friend',modeLabel:'How do you want to chat?',modeText:'💬 Text chat',modeVoice:'🎙️ Voice chat',modeNoteText:'Everyone starts with text chat. Inside, voice/video call buttons are there — a call starts only if the other side accepts.',modeTextSub:'Default · easy for everyone',modeVoiceSub:'Only if you want',campusTextFirst:'💬 Text chat first — easy for everyone. Voice/video call inside only if both agree.',modeNoteVoice:'Voice first: you connect by voice with someone who also chose voice. Microphone permission is needed.',inAppTitle:'Facebook / Messenger detected',inAppText:'Voice audio may fail inside this in-app browser. Please open this page in Chrome or Safari for voice chat.',openChrome:'Open in Chrome',findingVoice:'Finding someone…',findingVoiceNote:'Waiting for another voice user to join. Keep this page open.',voiceAiOfferText:'No one yet? Our AI friend Maya 🤖 can text-chat with you while you wait.',voiceAiBtn:'💬 Text chat with AI friend',connectingVoice:'Connecting…',connectedVoice:'Connected',blockReport:'🚩 Block and report',addFriend:'+ Add friend',keepPrivate:'Keep your name and number private',endBtn:'📞 End',nextBtn:'⏭️ Next',callEndedTitle:'Call ended',endedWith:'You spoke with {name} for {time}',rateQ:'How was the conversation & voice quality?',tagRespectful:'Respectful',tagClear:'Clear Audio',tagVibe:'Great Vibe',tagLag:'Lag / 3G Issue',tagLoud:'Too Loud',ratingThanks:'Thanks for your feedback!',findNext:'⏭️ Find Next',reportPartner:'🚩 Report Partner',backHome:'Back to home',micDenied:'Microphone permission was not given, so voice chat cannot start. You can allow the microphone in your browser settings, or switch to text chat.',switchText:'💬 Switch to text chat',prefWhole:'🌍 Whole world',youAreCode:'You are {name} in this call',reviewsTitle:'⭐ Reviews',reviewsEmpty:'No reviews yet. After a call you can rate and write one.',reviewsCount:'{avg} average · {n} reviews',devMsgBtn:'✉️ Message the developer privately',devMsgNote:'🔒 This message is private. Only the developer can read it — it is never shown publicly.',devMsgName:'Your name (optional)',devMsgContact:'Contact for reply (optional)',devMsgText:'Your message',devMsgSend:'Send privately',devMsgSent:'✅ Sent privately. Thank you!',devMsgFail:'Could not send. Please try again.',devMsgEmpty:'Please write a message first.',reviewCommentLabel:'Write a public comment (optional)',reviewCommentPh:'How was HelloStranger for you?',reviewCommentNote:'Your comment will be public with your codename. No phone numbers or links, please.',reviewSubmit:'Submit review',reviewNeedStars:'Please tap the stars first ⭐',reviewRejected:'Comment not accepted: please remove phone numbers, links or abusive words.',reviewRate:'Too many reviews — please wait a little.',reviewFail:'Could not submit. Please try again.',rulesTitle:'🤝 Our simple rules',rule18:'Adults only. If you are younger, please do not use HelloStranger.',ruleRespectTag:'RESPECT',ruleRespect:'Be kind. No harassment, threats, bullying or hate.',ruleCleanTag:'CLEAN',ruleClean:'No sexual content. Do not send it or ask for it.',rulePrivateTag:'PRIVATE',rulePrivate:'Please do not share personal information — your name, phone number, address, social accounts or passwords — with anyone here.',ruleLiabilityTag:'YOUR SAFETY',ruleLiability:'If you share personal information and face any problem because of it, the website authority will not be responsible for that.',tickerText:'🛡️ Do not share personal information — if you do and face a problem, the website authority is not responsible · 🔞 18+ only · 🤝 Please be respectful · 🔗 Links cannot be sent here',ruleNoAdsTag:'NO ADS',ruleNoAds:'No promoting, selling, scams or anything illegal.',ruleReportTag:'REPORT',ruleReport:'Report rule-breakers. Reporting blocks that person and stops you being matched with them again.',rulesNote:'Chats are relayed only and are not stored on our server — not even reported chats are saved.',scopeLabel:'Who do you want to meet?',scopeWorld:'🌍 Worldwide',scopeBd:'🇧🇩 Only Bangladesh',scopeNote:'Worldwide is the default. Choosing a district below switches to Only Bangladesh.',interestsLabel:'Match by interests (optional)',interestsNote:'We look for someone who shares an interest first, then widen after a short wait.',interestPh:'Add your own interest…',addInterest:'Add',intMusic:'Music',intSports:'Sports',intMovies:'Movies',intBooks:'Books',intTravel:'Travel',intTech:'Technology',intStudy:'Study',intFood:'Food',sharedInterest:'✨ You both like: {list}',safetyAsk:'🛡️ This stranger asked for personal details. This is an anonymous chat — you do not have to share your name, number, address or social accounts unless you truly want to.',safetyShare:'🛡️ Wait — this looks like a phone number or a link. Sharing it with a stranger can be risky. Send it anyway?',sendAnyway:'Send anyway',editMsg:'Edit message',seen:'Seen',prefBd:'🇧🇩 Only Bangladesh',campusBadge:'🎓 Campus mode',campusSub:'Sreepur Government College students — start with text chat, anonymously with your own campus.',campusNote:'A student initiative, not an official college service. Anyone can tap in — there is no student verification, so keep personal details private.',campusEnter:'🎓 Enter campus mode',campusExit:'🎓 Campus mode ON — tap to leave',programLabel:'Your programme (optional)',departmentLabel:'Department (optional)',departmentPh:'e.g. Management',moodLabel:'Your mood (optional)',campusMatchNote:'Campus mode shows only Sreepur Government College and matches campus students first. If nobody from campus is here after about 25 seconds, we will tell you clearly and connect you with someone outside — or you can tap to stay waiting in campus.',progAny:'Any programme',progHsc:'HSC',progHonours:'Honours',progDegree:'Degree',progMasters:'Masters',moodStudy:'📚 Study pressure',moodAdda:'☕ Light adda',moodSad:'🌧️ Feeling low',moodFun:'😄 Fun mode',moodTired:'😴 Tired',moodMusic:'🎵 Listening to music',campusPeer:'🎓 Sreepur Govt College campus',prefCampus:'🎓 Campus · শ্রীপুর সরকারি কলেজ',speedLabel:'⏱️ Speed adda (5 minutes)',speedNote:'If both of you turn this on, the chat runs for 5 minutes, then you can extend or move to the next person.',speedRunning:'⏱️ Speed adda',speedEndQ:'⏱️ 5 minutes are over! Extend for 5 more minutes, or meet the next person?',speedExtend:'Extend 5 minutes',speedNext:'Next person',speedExtendReq:'⏱️ They want to extend the speed adda by 5 minutes. Agree?',speedExtended:'⏱️ Extended! 5 more minutes.',speedDeclined:'They did not extend. You can keep chatting or press Skip.',shareTitle:'📲 Share HelloStranger',shareNote:'Scan the QR code or copy the link. The campus QR opens Sreepur Government College campus mode directly.',qrMainCap:'HelloStranger',qrCampusCap:'🎓 Campus mode',qrDownload:'⬇️ QR download',copyLink:'🔗 Copy link',copyCampusLink:'🎓 Copy campus link',shareBtn:'↗ Share',installApp:'📲 Install app on home screen',installNote:'Installing puts HelloStranger on your home screen. Chat still needs internet.',savedTitle:'🔖 Saved chats',savedNote:'Chats you saved stay only in this browser and delete themselves after 24 hours.',noSaved:'No saved chats yet. During a chat, tap 🔖 to save it for 24 hours.',chatSaved:'🔖 Chat saved in this browser for 24 hours. See Saved below.',saveEmpty:'Nothing to save yet — say something first.',deleteSaved:'Delete',savedExpires:'deletes itself {when}',navHome:'Home',navSaved:'Saved',navCampus:'Campus',navStart:'Start',icebreakerLabel:'💡 Icebreaker',slideBuilding:'🏫 Main college building',slideGate:'🚪 Main gate',slideShaheed:'🌺 Shaheed Minar',slideLibrary:'📚 Library & big mango tree',slideField:'⚽ College field',campusPlace:'শ্রীপুর সরকারি কলেজ · গাজীপুর — Sreepur Government College, Gazipur',campusAffil:'🎓 Your own campus, your own people',campusHeroLead:'Chat by text with another student from your own campus, keeping your identity private.',campusStartChat:'💬 Start Chat',codeJoinBtn:'🔑 Join with code',rulesBtn:'📜 Rules',installShort:'⬇️ Install app',overviewTitle:'At a glance',ovOnline:'Online Now',ovOnlineSub:'Live connections',ovChatting:'Now Chatting',ovChattingSub:'Users in chat',ovRooms:'Active Rooms',ovRoomsSub:'Chats + code + group',ovSaved:'Saved Chats',ovSavedSub:'In this browser (24h)',overviewNote:'Real numbers only — never faked. Small numbers at the start are normal; invite friends to join together.',featuresTitle:'What is inside',featText:'Text Chat',featTextSub:'Easy and fast, text first',featVoice:'Voice Call',featVoiceSub:'Only if both agree',featCommunity:'College Community',featCommunitySub:'Your own campus friends',featGames:'Play Games',featGamesSub:'Fun together in chat',featAi:'AI Friend Maya',featAiSub:'Outside campus when nobody is there — clearly labelled AI, never in campus human chat',featNoSignup:'No Sign-Up',featNoSignupSub:'No account, no profile',featPrograms:'HSC · Honours · Degree',featProgramsSub:'For Sreepur Government College students',featRespect:'Respect First',featRespectSub:'Do not share personal info',howTitle:'How chat works',how1:'Tick 18+ and press Start Chat — text chat begins first.',how2:'You meet another campus student anonymously. Same programme is preferred first.',how3:'Voice/video only if both agree. Skip, report or block anytime.',codeTitle:'🔑 Join with a code',codeNote:'Create a private code and share it with a friend, or enter a friend code for 1-1 text chat. Codes expire in 10 minutes.',codeCreate:'Create private code',codeCopy:'Copy code',codeEnterLabel:'Friend code',codePh:'e.g. AB3K9P',codeJoinGo:'Join with code',codeWaiting:'Waiting for your friend to join with this code…',codeExpiresIn:'Expires in {n} min. Share it only with your friend.',codeExpired:'This code has expired. Create a new one.',codeNotFound:'Wrong code — no room found. Check the code and try again.',codeFull:'That room is already full or finished.',codeSelf:'That is your own code. Share it with a friend instead.',codeCancelled:'Code cancelled.',codeCopied:'Code copied!',groupTitle:'👥 Campus Group Chat',groupNote:'One public group for campus students, with codenames. Keep personal info private.',groupEnter:'Enter group chat',groupLeave:'Leave',groupWarn:'⚠️ Public group: never share phone, address, social accounts or money details. Tap a name to block/report.',groupMembersN:'{n} in group',groupYouAre:'You are {name}',groupJoined:'{name} joined the group',groupLeft:'{name} left the group',groupSlow:'Slow down a little.',groupBlockedMsg:'Blocked. You will not see their group messages.',groupReportedMsg:'Reported and blocked.',groupBlockQ:'Block or report {name}?',navGroup:'Group',navJoin:'Join',linkAbout:'About',linkRules:'Rules',linkPrivacy:'Privacy',linkTerms:'Terms',linkHelp:'Help & Feedback',aboutText:'HelloStranger Campus is a student initiative for Sreepur Government College, Gazipur. It is not an official college service, and there is no student verification — anyone can tap in, so keep personal details private.',rulesText:'18+ only. Be respectful: no harassment, threats, bullying or hate. No sexual content. No personal info, ads, scams or anything illegal. Report rule-breakers; reporting blocks them.',privacyText:'No sign-up. One-to-one and group messages are relayed only and never stored on our server. Saved chats, history and settings stay only in your own browser. Anonymous visit counts (hashed browser id, no name/IP stored) help the developer see usage. If auto-translate is on, the text of incoming messages is sent to the free MyMemory translation service to show a Bangla/English translation — no name or account is sent, and you can turn it off with the 🌐 button in chat.',termsText:'Please use HelloStranger responsibly and at your own risk. This is a free service provided as-is; it may sometimes be slow or unavailable. Be respectful, do not harass anyone, and never send sexual content, advertisements or scams. Please do not share personal information — name, phone number, address, social accounts, passwords or money details. If you share such information and face any problem because of it, the website authority will not be responsible. Report anyone who breaks these rules.',helpText:'Use the private developer message on the home page, or the public Reviews section after a call. For safety problems in chat, press Report/Block immediately.',installHint:'If no install prompt appears, use your browser menu: Add to Home screen. Chat still needs internet.',faq1q:'Do I need an account?',faq1a:'No. No sign-up, no name, no profile. Open the page, press start and say hi.',faq2q:'Are my chats saved?',faq2a:'Messages pass between the two of you and are never stored on the server. Saved chats and history stay only in your own browser.',faq3q:'How do calls work?',faq3a:'In text chat, a call starts only if both agree. In voice mode, both of you chose voice, so you connect by voice directly.',faq4q:'What is campus mode?',faq4a:'A space for Sreepur Government College students to meet each other anonymously. It is a student initiative, not an official college service, and anyone can tap in — so keep personal details private.',faq5q:'What if someone is rude?',faq5a:'Press Skip, or Report / Block. You will not be matched with someone you reported or blocked again.',faq6q:'Is it free? Do I need to install anything?',faq6a:'Completely free, and nothing to install. You may add it to your home screen if you like; chat still needs internet.'},
bn:{tabChat:'💬 চ্যাট',tabFriends:'👥 বন্ধু',tabHistory:'🕘 ইতিহাস',tabSettings:'⚙️ সেটিংস',h1:'দুজন মানুষ। একটা হ্যালো।',lead:'Start চাপলেই পৃথিবীর যেকোনো জায়গার নতুন কারো সঙ্গে কথা বলতে পারবেন। কোনো account নেই, profile নেই, আর আপনার message আমাদের server-এ কখনো জমা থাকে না।',p1:'✍️ আগে লেখা chat, sign-up লাগবে না',p2:'📞 Audio / video call শুধু দুজনেই রাজি হলে',p3:'🎮 Chat-এর ভেতরেই games',p4:'⏭️ যখন খুশি Skip করুন',nickname:'আপনার nickname (ঐচ্ছিক)',country:'আপনার দেশ (ধরা না পড়লে)',whoChat:'কাদের সঙ্গে chat করতে চান? (ঐচ্ছিক)',upazila:'উপজেলা (ঐচ্ছিক)',areaNote:'Default-এ সারা বিশ্বের যে কারো সঙ্গে chat হবে। জেলা/উপজেলা বাছলে আগে কাছের মানুষ খুঁজবে, না পেলে কিছুক্ষণ পর সবার সঙ্গে মিলিয়ে দেবে। জেলা/উপজেলা বাছলেই শুধু সেটা অপরজন দেখতে পাবে।',agePre:'আমার বয়স ১৮+ এবং আমি সকল ',ageRules:'নীতিমালা',agePost:' মানছি',ageHint:'👆 আগে এখানে টিক দিন, তারপর Start করুন',start:'▶ Chat শুরু করুন',warn:'শুধু প্রাপ্তবয়স্কদের জন্য (১৮+)। অপরিচিত কাউকে কখনো আপনার phone number, ঠিকানা, password বা টাকার তথ্য দেবেন না।',faq:'প্রশ্ন',notStored:'🔒 Server-এ জমা থাকে না',typing:'অপরজন লিখছেন…',invitePlay:'খেলতে ডাকুন',skip:'Skip',say:'কিছু লিখুন…',friends:'বন্ধু',friendsNote:'যাদের সঙ্গে দুজনেই যোগাযোগ রাখতে চেয়েছেন। শুধু এই browser-এই থাকে — account লাগে না।',history:'ইতিহাস',historyNote:'এই browser-এ আপনার সাম্প্রতিক chat (৭ দিন)। আমাদের server-এ কখনো নয়।',clearHistory:'ইতিহাস মুছুন',settings:'Chat সেটিংস',settingsNote:'কাদের সঙ্গে দেখা হবে আর আপনার দেশ পরের chat থেকে কার্যকর হবে। এই chat-টা এমনই থাকবে।',whoMeet:'কাদের সঙ্গে দেখা হবে',showCountry:'আমার দেশ দেখান',showCountryNote:'যাদের সঙ্গে দেখা হবে তারা আপনার দেশ দেখবে, এর বেশি কিছু নয়।',passport:'Passport',saveHistory:'ইতিহাসে chat রাখুন',saveHistoryNote:'আপনার chat এই browser-এ ৭ দিন থাকে, আমাদের server-এ কখনো নয়।',device:'এই device',sounds:'শব্দ',soundsNote:'কাউকে পেলে বা কেউ লিখলে শব্দ হবে।',dark:'Dark mode',darkNote:'গাঢ় page-এ হালকা লেখা।',backChat:'💬 Chat-এ ফিরুন',footer:'HelloStranger — ভদ্র থাকুন, নিরাপদ থাকুন। শুধু প্রাপ্তবয়স্ক (১৮+)।',mute:'🎙️ Mute',unmute:'🔇 Unmute',camOff:'📷 Camera বন্ধ',camOn:'📷 Camera চালু',endCall:'Call শেষ করুন',wholeWorld:'🌍 সারা বিশ্ব / Whole world (default)',anyUpazila:'সব উপজেলা / Any upazila',anyone:'যে কেউ, যেকোনো জায়গায়',only:'শুধু',finding:'কাউকে খুঁজছি…',waiting:'অপরিচিত কারো জন্য অপেক্ষা…',looking:'অপরিচিত কাউকে খুঁজছি… এখনো কেউ online না থাকলে একটু থাকুন, অথবা share বাটন ↗ দিয়ে বন্ধুকে ডাকুন',matched:'আপনি {where}-এর সঙ্গে chat করছেন। হ্যালো বলুন!\nভদ্র থাকুন, ব্যক্তিগত তথ্য নিজের কাছে রাখুন।\nMessage শুধু পৌঁছে দেওয়া হয়, আমাদের server-এ কখনো জমা থাকে না।',left:'অপরজন চলে গেছেন',leftMsg:'অপরজন চলে গেছেন। নতুন কারো জন্য Skip চাপুন।',reported:'Report করা হয়েছে। তাঁর সঙ্গে আর মিলিয়ে দেওয়া হবে না। নতুন কারো জন্য Skip চাপুন।',blocked:'Block করা হয়েছে। তাঁর সঙ্গে আর মিলিয়ে দেওয়া হবে না। নতুন কারো জন্য Skip চাপুন।',keepSent:'🤝 যোগাযোগ রাখার অনুরোধ পাঠানো হয়েছে। তিনিও রাজি হলে বন্ধু তালিকায় থাকবে।',keepTheirs:'🤝 তিনি যোগাযোগ রাখতে চান। আপনিও রাজি হলে 🤝 চাপুন।',keepBoth:'🤝 দুজনেই যোগাযোগ রাখতে চেয়েছেন। বন্ধু তালিকায় রাখা হয়েছে (শুধু এই browser-এ)।',accept:'রাজি',decline:'রাজি নই',cancel:'বাতিল',report:'Report',blockOnly:'শুধু Block',reportQ:'এই ব্যক্তিকে report করবেন?<br>তাঁর সঙ্গে আর মিলিয়ে দেওয়া হবে না।',gameInvite:'🎮 তিনি আপনাকে <b>{game}</b> খেলতে ডেকেছেন।',gameDeclined:'তিনি খেলতে রাজি হননি।',gameEnded:'খেলা শেষ।',gameStarted:'🎮 {game} শুরু হয়েছে।',invited:'🎮 তাঁকে {game} খেলতে ডাকা হয়েছে…',waitMatch:'আগে কারো সঙ্গে মিলিয়ে দেওয়া পর্যন্ত অপেক্ষা করুন।',callReq:'{kind} call-এর অনুরোধ।<br>শুধু কথা বলতে চাইলে রাজি হোন।',audio:'📞 Audio',video:'🎥 Video',callRequested:'{kind} call-এর অনুরোধ পাঠানো হয়েছে। তিনি রাজি হওয়ার অপেক্ষা…',callDeclined:'Call-এ রাজি হননি। Chat চালিয়ে যেতে পারেন।',callEnded:'Call শেষ। আবার chat-এ।',noMedia:'Camera/microphone-এর অনুমতি দেওয়া হয়নি, তাই call শুরু করা যাচ্ছে না।',connecting:'{kind} call যোগ হচ্ছে…',connected:'{kind} call যোগ হয়েছে',connLost:'Connection হারিয়ে গেছে। আবার চেষ্টা করতে Skip চাপুন।',couldNot:'যোগ করা যায়নি। Internet দেখে Skip চাপুন।',ageAlert:'দয়া করে নিশ্চিত করুন আপনার বয়স ১৮ বা তার বেশি।',linkCopied:'Link copy হয়েছে। বন্ধুকে পাঠান!',online:'অনলাইন',onlineNow:'অনলাইন',somewhere:'🌍 কোথাও',passportCount:'যে দেশের মানুষের সঙ্গে দেখা হয়েছে: {n}',noFriends:'এখনো বন্ধু নেই। কারো সঙ্গে chat করে দুজনেই 🤝 চাপুন।',noHistory:'এখনো রাখা chat নেই।',quitGame:'খেলা ছাড়ুন',yourTurn:'আপনার পালা',theirTurn:'তাঁর পালা',youAre:'আপনি',pickOne:'একটা বাছুন',chooseOne:'একটা বেছে নিন',waitingThem:'তাঁর জন্য অপেক্ষা…',draw:'ড্র!',youWin:'আপনি জিতেছেন! 🎉',theyWin:'তিনি জিতেছেন।',matchedChoice:'🎮 মিলে গেছে! একই পছন্দ।',diffChoice:'🎮 আলাদা পছন্দ — জিজ্ঞেস করুন কেন!',aiNotice:'কোনো মানুষ পাওয়া যায়নি, তাই AI বন্ধু Maya 🤖 এসেছে — মানুষ এলে জানিয়ে দেব।',aiSub:'🤖 AI বন্ধু — মানুষ নন · Server-এ জমা থাকে না',aiTyping:'Maya 🤖 লিখছে…',campusFallbackNotice:'🎓 শ্রীপুর সরকারি কলেজে এখন কেউ নেই। {n} সেকেন্ডে আপনার connection transfer করা হচ্ছে — বাইরের, বিশ্বের একজন মানুষ আপনার সঙ্গে কথা বলতে ইচ্ছুক।',campusStayBtn:'ক্যাম্পাসেই অপেক্ষা করব',translateToggle:'বাংলা ⇄ English auto-translate',blockListTitle:'🚫 Block list / ব্লক তালিকা',blockListNote:'যাদের block করেছেন তাঁদের সঙ্গে আর match হবে না। শুধু এই browser-এ থাকে।',blockListEmpty:'এখনো কেউ blocked নেই।',unblock:'Unblock করুন',blockedOn:'Block করা হয়েছে {date}',maintenanceDefault:'🛠️ এখন maintenance চলছে। দয়া করে একটু পরে আবার চেষ্টা করুন।',restrictedReports:'⛔ কয়েকজন আপনার বিরুদ্ধে report করেছেন, তাই প্রায় {n} মিনিট chat সাময়িকভাবে বন্ধ আছে। দয়া করে সম্মানজনক আচরণ করুন।',restrictedAdmin:'⛔ Admin প্রায় {n} মিনিটের জন্য আপনার chat সাময়িকভাবে বন্ধ করেছেন।',restrictedLink:'⛔ বারবার link পাঠানোর চেষ্টা — প্রায় {n} মিনিট chat সাময়িকভাবে বন্ধ আছে।',unrestricted:'✅ আপনার restriction তুলে নেওয়া হয়েছে। আবার chat করতে পারবেন।',adminEnded:'Admin এই chat শেষ করেছেন।',adminDisconnected:'Admin আপনাকে disconnect করেছেন।',groupCleared:'🧹 Admin group-এর message মুছে দিয়েছেন।',linkBlocked:'🛡️ নিরাপত্তার খাতিরে এখানে link পাঠানো যাবে না, দয়া করে link পাঠাবেন না। বারবার পাঠালে আপনার access সাময়িকভাবে বন্ধ (ban) হয়ে যেতে পারে।',linkRestricted:'⛔ বারবার link পাঠানোর চেষ্টা হয়েছে — প্রায় {n} মিনিটের জন্য message পাঠানো সাময়িকভাবে বন্ধ আছে। দয়া করে link ছাড়া chat করুন।',campusTransferred:'🌍 আপনার connection transfer করা হচ্ছে — বাইরের একজন মানুষ আপনার সঙ্গে কথা বলতে ইচ্ছুক। (শ্রীপুর সরকারি কলেজে এখন কেউ না থাকায় ইনি campus-এর ছাত্র/ছাত্রী নন।)',campusFallbackMatched:'{flag} {country} থেকে যুক্ত হচ্ছো — আপনার connection transfer করা হয়েছে, {country}-এর একজন মানুষ আপনার সঙ্গে কথা বলতে ইচ্ছুক। হ্যালো বলুন! 👋',campusTransferredBd:'🇧🇩 বাংলাদেশ — আপনার connection transfer করা হচ্ছে, বাংলাদেশের অন্য জায়গার একজন মানুষ আপনার সঙ্গে কথা বলতে ইচ্ছুক। (শ্রীপুর সরকারি কলেজে এখন কেউ না থাকায় ইনি campus-এর ছাত্র/ছাত্রী নন।)',campusStaying:'🎓 ঠিক আছে — শুধু campus-এই থাকছো। শ্রীপুর সরকারি কলেজের কারো জন্য অপেক্ষা চলবে।',humanArrived:'🎉 একজন মানুষ এসেছেন! {n} সেকেন্ডে তাঁর সঙ্গে যোগ করে দিচ্ছি…',stayWithAi:'AI-এর সঙ্গেই থাকব',aiTitle:'Maya 🤖 AI বন্ধু',modeLabel:'কীভাবে chat করতে চান?',modeText:'💬 লেখা chat',modeVoice:'🎙️ Voice chat',modeNoteText:'সবাই লেখা chat দিয়েই শুরু করবেন। ভেতরে voice/video call বাটন থাকবে — অপরজন রাজি হলেই call শুরু হবে।',modeTextSub:'Default · সবার জন্য সহজ',modeVoiceSub:'শুধু চাইলে',campusTextFirst:'💬 আগে লেখা chat — সবার জন্য সহজ। ভেতরে voice/video call শুধু দুজনেই রাজি হলে।',modeNoteVoice:'আগে voice: যিনিও voice বেছেছেন তাঁর সঙ্গে voice-এ যোগ হবেন। Microphone-এর অনুমতি লাগবে।',inAppTitle:'Facebook / Messenger ধরা পড়েছে',inAppText:'এই in-app browser-এর ভেতরে voice শোনা নাও যেতে পারে। Voice chat-এর জন্য দয়া করে Chrome বা Safari-তে page-টা খুলুন।',openChrome:'Chrome-এ খুলুন',findingVoice:'কাউকে খুঁজছি…',findingVoiceNote:'আরেকজন voice user আসার অপেক্ষা। Page-টা খোলা রাখুন।',voiceAiOfferText:'এখনো কেউ নেই? অপেক্ষার সময় আমাদের AI বন্ধু Maya 🤖 লেখা chat করতে পারে।',voiceAiBtn:'💬 AI বন্ধুর সঙ্গে লেখা chat',connectingVoice:'যোগ হচ্ছে…',connectedVoice:'যোগ হয়েছে',blockReport:'🚩 Block ও report',addFriend:'+ বন্ধু যোগ করুন',keepPrivate:'নাম ও নম্বর গোপন রাখুন',endBtn:'📞 শেষ করুন',nextBtn:'⏭️ পরের জন',callEndedTitle:'Call শেষ হয়েছে',endedWith:'আপনি {name}-এর সঙ্গে {time} কথা বলেছেন',rateQ:'কথাবার্তা ও voice-এর মান কেমন ছিল?',tagRespectful:'ভদ্র আচরণ',tagClear:'পরিষ্কার শব্দ',tagVibe:'দারুণ অনুভূতি',tagLag:'Lag / 3G সমস্যা',tagLoud:'খুব জোরে শব্দ',ratingThanks:'মতামতের জন্য ধন্যবাদ!',findNext:'⏭️ পরের জনকে খুঁজুন',reportPartner:'🚩 সঙ্গীকে report করুন',backHome:'Home-এ ফিরুন',micDenied:'Microphone-এর অনুমতি দেওয়া হয়নি, তাই voice chat শুরু করা যাচ্ছে না। Browser settings থেকে microphone চালু করতে পারেন, অথবা লেখা chat-এ যেতে পারেন।',switchText:'💬 লেখা chat-এ যান',prefWhole:'🌍 সারা বিশ্ব',youAreCode:'এই call-এ আপনি {name}',reviewsTitle:'⭐ মতামত',reviewsEmpty:'এখনো কোনো মতামত নেই। Call-এর পর rating দিয়ে লিখতে পারবেন।',reviewsCount:'গড় {avg} · {n}টি মতামত',devMsgBtn:'✉️ Developer-কে ব্যক্তিগত বার্তা',devMsgNote:'🔒 এই বার্তা ব্যক্তিগত। শুধু developer-ই পড়তে পারবেন — কখনো public হবে না।',devMsgName:'আপনার নাম (ঐচ্ছিক)',devMsgContact:'উত্তরের জন্য যোগাযোগ (ঐচ্ছিক)',devMsgText:'আপনার বার্তা',devMsgSend:'ব্যক্তিগতভাবে পাঠান',devMsgSent:'✅ ব্যক্তিগতভাবে পাঠানো হয়েছে। ধন্যবাদ!',devMsgFail:'পাঠানো যায়নি। আবার চেষ্টা করুন।',devMsgEmpty:'আগে বার্তাটা লিখুন।',reviewCommentLabel:'Public মতামত লিখুন (ঐচ্ছিক)',reviewCommentPh:'HelloStranger আপনার কেমন লাগল?',reviewCommentNote:'আপনার মতামত codename-সহ public হবে। Phone number বা link দেবেন না।',reviewSubmit:'মতামত জমা দিন',reviewNeedStars:'আগে star-এ tap করুন ⭐',reviewRejected:'মতামত নেওয়া হয়নি: phone number, link বা খারাপ শব্দ বাদ দিন।',reviewRate:'অনেক মতামত দেওয়া হয়েছে — একটু অপেক্ষা করুন।',reviewFail:'জমা দেওয়া যায়নি। আবার চেষ্টা করুন।',rulesTitle:'🤝 আমাদের সহজ নিয়ম',rule18:'শুধু প্রাপ্তবয়স্কদের জন্য। বয়স কম হলে দয়া করে HelloStranger ব্যবহার করবেন না।',ruleRespectTag:'সম্মান',ruleRespect:'ভদ্র থাকুন। হয়রানি, হুমকি, বুলিং বা ঘৃণা নয়।',ruleCleanTag:'পরিষ্কার',ruleClean:'যৌন বিষয় নয়। পাঠাবেন না, চাইবেনও না।',rulePrivateTag:'গোপন',rulePrivate:'দয়া করে ব্যক্তিগত তথ্য দেবেন না — আপনার নাম, phone number, ঠিকানা, social account বা password কারো সঙ্গে share করবেন না।',ruleLiabilityTag:'আপনার নিরাপত্তা',ruleLiability:'ব্যক্তিগত তথ্য দিয়ে যদি কোনো সমস্যায় পড়েন, তার জন্য ওয়েবসাইট কর্তৃপক্ষ দায়ী থাকবে না।',tickerText:'🛡️ ব্যক্তিগত তথ্য দেবেন না — দিলে সমস্যার দায় ওয়েবসাইট কর্তৃপক্ষের নয় · 🔞 শুধু ১৮+ · 🤝 সম্মান বজায় রাখুন · 🔗 এখানে link পাঠানো যাবে না',ruleNoAdsTag:'বিজ্ঞাপন নয়',ruleNoAds:'প্রচার, বিক্রি, প্রতারণা বা বেআইনি কিছু নয়।',ruleReportTag:'REPORT',ruleReport:'নিয়ম ভাঙলে report করুন। Report করলে সেই ব্যক্তি block হবে এবং তাঁর সঙ্গে আর মিলিয়ে দেওয়া হবে না।',rulesNote:'Chat শুধু পৌঁছে দেওয়া হয়, আমাদের server-এ জমা থাকে না — report করা chat-ও রাখা হয় না।',scopeLabel:'কাদের সঙ্গে দেখা করতে চান?',scopeWorld:'🌍 সারা বিশ্ব',scopeBd:'🇧🇩 শুধু বাংলাদেশ',scopeNote:'Default সারা বিশ্ব। নিচে জেলা বাছলে শুধু বাংলাদেশ হয়ে যাবে।',interestsLabel:'আগ্রহ অনুযায়ী match (ঐচ্ছিক)',interestsNote:'আগে একই আগ্রহের কাউকে খুঁজবে, না পেলে কিছুক্ষণ পর সবার সঙ্গে মিলিয়ে দেবে।',interestPh:'নিজের আগ্রহ লিখুন…',addInterest:'যোগ করুন',intMusic:'গান',intSports:'খেলা',intMovies:'সিনেমা',intBooks:'বই',intTravel:'ভ্রমণ',intTech:'প্রযুক্তি',intStudy:'পড়াশোনা',intFood:'খাবার',sharedInterest:'✨ দুজনেরই পছন্দ: {list}',safetyAsk:'🛡️ অপরজন ব্যক্তিগত তথ্য চেয়েছেন। এটা বেনামি chat — আপনি সত্যিই না চাইলে নাম, নম্বর, ঠিকানা বা social account দেওয়ার দরকার নেই।',safetyShare:'🛡️ এক মিনিট — এটা phone number বা link মনে হচ্ছে। অপরিচিত কাউকে দেওয়া ঝুঁকির হতে পারে। তবু পাঠাবেন?',sendAnyway:'তবু পাঠান',editMsg:'Message বদলান',seen:'দেখা হয়েছে',prefBd:'🇧🇩 শুধু বাংলাদেশ',campusBadge:'🎓 Campus mode',campusSub:'শ্রীপুর সরকারি কলেজের শিক্ষার্থীরা — আগে লেখা chat, নিজের campus-এর সঙ্গেই বেনামে।',campusNote:'এটা শিক্ষার্থীদের উদ্যোগ, কলেজের official service নয়। যে কেউ ঢুকতে পারে — student verification নেই, তাই ব্যক্তিগত তথ্য গোপন রাখুন।',campusEnter:'🎓 Campus mode-এ ঢুকুন',campusExit:'🎓 Campus mode চালু — বের হতে tap করুন',programLabel:'আপনার programme (ঐচ্ছিক)',departmentLabel:'বিভাগ (ঐচ্ছিক)',departmentPh:'যেমন: Management',moodLabel:'আপনার mood (ঐচ্ছিক)',campusMatchNote:'Campus mode-এ শুধু শ্রীপুর সরকারি কলেজই দেখাবে, আগে campus-এর ছাত্র/ছাত্রীর সঙ্গেই match হবে। প্রায় ২৫ সেকেন্ডে campus-এর কেউ না এলে স্পষ্ট জানিয়ে বাইরের মানুষের সঙ্গে যুক্ত করা হবে — চাইলে tap করে campus-এই অপেক্ষা করতে পারবে।',progAny:'যেকোনো programme',progHsc:'HSC',progHonours:'Honours',progDegree:'Degree',progMasters:'Masters',moodStudy:'📚 পড়ার চাপে আছি',moodAdda:'☕ হালকা আড্ডা',moodSad:'🌧️ মন খারাপ',moodFun:'😄 ফান মোড',moodTired:'😴 ক্লান্ত লাগছে',moodMusic:'🎵 গান শুনছি',campusPeer:'🎓 শ্রীপুর সরকারি কলেজ campus',prefCampus:'🎓 Campus · শ্রীপুর সরকারি কলেজ',speedLabel:'⏱️ Speed আড্ডা (৫ মিনিট)',speedNote:'দুজনেই চালু করলে chat ৫ মিনিট চলবে, তারপর বাড়াতে বা পরের জনের কাছে যেতে পারবেন।',speedRunning:'⏱️ Speed আড্ডা',speedEndQ:'⏱️ ৫ মিনিট শেষ! আরও ৫ মিনিট বাড়াবেন, নাকি পরের জনের কাছে যাবেন?',speedExtend:'আরও ৫ মিনিট বাড়ান',speedNext:'পরের জন',speedExtendReq:'⏱️ তিনি speed আড্ডা আরও ৫ মিনিট বাড়াতে চান। রাজি?',speedExtended:'⏱️ বাড়ানো হয়েছে! আরও ৫ মিনিট।',speedDeclined:'তিনি বাড়াতে রাজি হননি। Chat চালিয়ে যেতে বা Skip চাপতে পারেন।',shareTitle:'📲 HelloStranger share করুন',shareNote:'QR code scan করুন বা link copy করুন। Campus QR সরাসরি শ্রীপুর সরকারি কলেজ campus mode খুলবে।',qrMainCap:'HelloStranger',qrCampusCap:'🎓 Campus mode',qrDownload:'⬇️ QR download',copyLink:'🔗 Link copy করুন',copyCampusLink:'🎓 Campus link copy করুন',shareBtn:'↗ Share করুন',installApp:'📲 Home screen-এ app install করুন',installNote:'Install করলে HelloStranger home screen-এ থাকবে। Chat-এর জন্য internet লাগবেই।',savedTitle:'🔖 Saved chat',savedNote:'Saved chat শুধু এই browser-এই থাকে এবং ২৪ ঘণ্টা পর নিজে নিজে মুছে যায়।',noSaved:'এখনো saved chat নেই। Chat চলাকালে 🔖 চাপলে ২৪ ঘণ্টার জন্য রাখা যাবে।',chatSaved:'🔖 Chat এই browser-এ ২৪ ঘণ্টার জন্য saved হয়েছে। নিচে Saved-এ দেখুন।',saveEmpty:'রাখার মতো কিছু নেই — আগে কিছু লিখুন।',deleteSaved:'মুছুন',savedExpires:'নিজে মুছে যাবে {when}',navHome:'Home',navSaved:'Saved',navCampus:'Campus',navStart:'Start',icebreakerLabel:'💡 Icebreaker',slideBuilding:'🏫 মূল কলেজ ভবন',slideGate:'🚪 প্রধান গেট',slideShaheed:'🌺 শহীদ মিনার',slideLibrary:'📚 লাইব্রেরি ও বড় আমগাছ',slideField:'⚽ কলেজ মাঠ',campusPlace:'শ্রীপুর সরকারি কলেজ · গাজীপুর',campusAffil:'🎓 নিজের campus, নিজের মানুষ',campusHeroLead:'পরিচয় গোপন রেখে campus-এর আরেকজন শিক্ষার্থীর সঙ্গে text chat করুন।',campusStartChat:'💬 Start Chat',codeJoinBtn:'🔑 কোড দিয়ে যুক্ত হোন',rulesBtn:'📜 নিয়মাবলি',installShort:'⬇️ অ্যাপ ইনস্টল',overviewTitle:'সংক্ষেপ সারাংশ',ovOnline:'Online Now',ovOnlineSub:'Live connections',ovChatting:'Now Chatting',ovChattingSub:'Users in chat',ovRooms:'Active Rooms',ovRoomsSub:'Chat + code + group',ovSaved:'Saved Chats',ovSavedSub:'এই browser-এ (২৪ ঘণ্টা)',overviewNote:'শুধু আসল সংখ্যা — কখনো ভুয়া নয়। শুরুতে সংখ্যা ছোট থাকা স্বাভাবিক; বন্ধুদের একসঙ্গে ঢুকতে ডাকুন।',featuresTitle:'যা যা আছে',featText:'Text Chat',featTextSub:'সহজ ও দ্রুত, আগে লেখা chat',featVoice:'Voice Call',featVoiceSub:'শুধু দুজনেই রাজি হলে',featCommunity:'College Community',featCommunitySub:'নিজের campus-এর বন্ধুদের সঙ্গে',featGames:'Play Games',featGamesSub:'একসঙ্গে মজা করুন',featAi:'AI Friend Maya',featAiSub:'Campus-এর বাইরে কেউ না থাকলে — স্পষ্ট AI লেখা থাকে, campus human chat-এ কখনো নয়',featNoSignup:'No Sign-Up',featNoSignupSub:'Account নেই, profile নেই',featPrograms:'HSC · Honours · Degree',featProgramsSub:'শ্রীপুর সরকারি কলেজের শিক্ষার্থীদের জন্য',featRespect:'সম্মান আগে',featRespectSub:'ব্যক্তিগত তথ্য শেয়ার করবেন না',howTitle:'যেভাবে chat কাজ করে',how1:'১৮+ tick দিয়ে Start Chat চাপুন — আগে লেখা chat শুরু হবে।',how2:'বেনামে campus-এর আরেকজন শিক্ষার্থীর সঙ্গে দেখা হবে। একই programme আগে খুঁজবে।',how3:'Voice/video শুধু দুজনেই রাজি হলে। Skip, report বা block যেকোনো সময়।',codeTitle:'🔑 কোড দিয়ে যুক্ত হোন',codeNote:'Private code বানিয়ে বন্ধুকে দিন, অথবা বন্ধুর code দিয়ে 1-1 text chat-এ যুক্ত হোন। Code ১০ মিনিটে শেষ হয়ে যায়।',codeCreate:'Private code বানান',codeCopy:'Code copy করুন',codeEnterLabel:'বন্ধুর code',codePh:'যেমন: AB3K9P',codeJoinGo:'Code দিয়ে যুক্ত হোন',codeWaiting:'বন্ধু এই code দিয়ে যুক্ত হওয়ার অপেক্ষা…',codeExpiresIn:'{n} মিনিটে শেষ হবে। শুধু বন্ধুকেই দিন।',codeExpired:'এই code-এর সময় শেষ। নতুন code বানান।',codeNotFound:'ভুল code — কোনো room পাওয়া যায়নি। Code দেখে আবার চেষ্টা করুন।',codeFull:'ওই room ভরে গেছে বা শেষ হয়ে গেছে।',codeSelf:'এটা আপনার নিজের code। বন্ধুকে দিন।',codeCancelled:'Code বাতিল করা হয়েছে।',codeCopied:'Code copy হয়েছে!',groupTitle:'👥 Campus Group Chat',groupNote:'Campus শিক্ষার্থীদের জন্য একটি public group, codename-সহ। ব্যক্তিগত তথ্য গোপন রাখুন।',groupEnter:'Group chat-এ ঢুকুন',groupLeave:'বের হোন',groupWarn:'⚠️ Public group: phone, ঠিকানা, social account বা টাকার তথ্য কখনো দেবেন না। Block/report করতে নামে tap করুন।',groupMembersN:'Group-এ {n} জন',groupYouAre:'আপনি {name}',groupJoined:'{name} group-এ যোগ দিয়েছেন',groupLeft:'{name} group ছেড়েছেন',groupSlow:'একটু ধীরে লিখুন।',groupBlockedMsg:'Block করা হয়েছে। তাঁর group message আর দেখবেন না।',groupReportedMsg:'Report ও block করা হয়েছে।',groupBlockQ:'{name}-কে block বা report করবেন?',navGroup:'Group',navJoin:'Join',linkAbout:'About — আমাদের সম্পর্কে',linkRules:'Rules — নিয়মাবলি',linkPrivacy:'Privacy — গোপনীয়তা',linkTerms:'Terms — শর্তাবলি',linkHelp:'Help & Feedback — সাহায্য',aboutText:'HelloStranger Campus হলো শ্রীপুর সরকারি কলেজ, গাজীপুরের — শিক্ষার্থীদের নিজস্ব উদ্যোগ। এটা কলেজের official service নয়, student verification-ও নেই — যে কেউ ঢুকতে পারে, তাই ব্যক্তিগত তথ্য গোপন রাখুন।',rulesText:'শুধু ১৮+। ভদ্র থাকুন: হয়রানি, হুমকি, বুলিং বা ঘৃণা নয়। যৌন বিষয় নয়। ব্যক্তিগত তথ্য, বিজ্ঞাপন, প্রতারণা বা বেআইনি কিছু নয়। নিয়ম ভাঙলে report করুন; report করলে block হয়ে যাবে।',privacyText:'Sign-up নেই। 1-1 ও group message শুধু পৌঁছে দেওয়া হয়, server-এ কখনো জমা থাকে না। Saved chat, history আর settings শুধু আপনার browser-এ থাকে। বেনামি visit count (hashed browser id, নাম/IP জমা নয়) developer-কে ব্যবহার বুঝতে সাহায্য করে। Auto-translate চালু থাকলে আসা message-এর লেখা বাংলা/English অনুবাদের জন্য free MyMemory translation service-এ পাঠানো হয় — নাম/account পাঠানো হয় না, chat-এর 🌐 বাটনে বন্ধ করা যায়।',termsText:'দয়া করে দায়িত্বশীলভাবে ও নিজ দায়িত্বে HelloStranger ব্যবহার করুন। এটি free service, যেমন আছে তেমনই দেওয়া হয়; মাঝে মাঝে ধীর বা বন্ধ থাকতে পারে। সম্মান বজায় রাখুন, কাউকে হয়রানি করবেন না, যৌন বিষয়, বিজ্ঞাপন বা প্রতারণামূলক কিছু পাঠাবেন না। ব্যক্তিগত তথ্য — নাম, phone number, ঠিকানা, social account, password বা টাকার তথ্য — দয়া করে দেবেন না। এসব তথ্য দিয়ে কোনো সমস্যায় পড়লে ওয়েবসাইট কর্তৃপক্ষ দায়ী থাকবে না। নিয়ম ভাঙলে report করুন।',helpText:'Home page-এর ব্যক্তিগত developer message ব্যবহার করুন, অথবা call-এর পর public Reviews-এ লিখুন। Chat-এ নিরাপত্তা সমস্যা হলে সঙ্গে সঙ্গে Report/Block চাপুন।',installHint:'Install prompt না এলে browser menu থেকে Add to Home screen করুন। Chat-এর জন্য internet লাগবেই।',faq1q:'Account লাগবে কি?',faq1a:'না। Sign-up নেই, নাম নেই, profile নেই। Page খুলুন, start চাপুন, হ্যালো বলুন।',faq2q:'আমার chat কি জমা থাকে?',faq2a:'Message দুজনের মধ্যে যায়, server-এ কখনো জমা থাকে না। Saved chat আর history শুধু আপনার নিজের browser-এ থাকে।',faq3q:'Call কীভাবে হয়?',faq3a:'লেখা chat-এ দুজনেই রাজি হলেই call শুরু হয়। Voice mode-এ দুজনেই voice বেছেছেন, তাই সরাসরি voice-এ যোগ হবেন।',faq4q:'Campus mode কী?',faq4a:'শ্রীপুর সরকারি কলেজের শিক্ষার্থীদের বেনামে একে অপরের সঙ্গে দেখা করার জায়গা। এটা শিক্ষার্থীদের উদ্যোগ, কলেজের official service নয়, আর যে কেউ ঢুকতে পারে — তাই ব্যক্তিগত তথ্য গোপন রাখুন।',faq5q:'কেউ খারাপ আচরণ করলে?',faq5a:'Skip চাপুন, অথবা Report / Block করুন। যাকে report/block করেছেন তাঁর সঙ্গে আর মিলিয়ে দেওয়া হবে না।',faq6q:'এটা কি free? কিছু install করতে হবে?',faq6a:'সম্পূর্ণ free, install করার দরকার নেই। চাইলে home screen-এ রাখতে পারেন; chat-এর জন্য internet লাগবেই।'}
};
let lang = settings.lang || ((navigator.language || '').toLowerCase().startsWith('bn') ? 'bn' : 'en');
function t(key, vars) {
  let s = (I18N[lang] && key in I18N[lang]) ? I18N[lang][key] : (key in I18N.en ? I18N.en[key] : key);
  if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
}
/* Online count: hide the number while few people are online (it discourages
   visitors); show the real count only from ONLINE_SHOW_MIN up. Never faked. */
let lastOnline = null;
const ONLINE_SHOW_MIN = 50;
function renderOnline(n) {
  if (typeof n === 'number') lastOnline = n;
  const el = $('onlineCount'); if (!el) return;
  el.textContent = (lastOnline !== null && lastOnline >= ONLINE_SHOW_MIN)
    ? lastOnline + ' ' + t('online') : t('onlineNow');
}
function applyLang() {
  document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  const sel = $('langSelect'); if (sel) sel.value = lang;
  renderOnline();
  if (typeof peer !== 'undefined' && peer && peer.isAI) $('peerSub').textContent = t('aiSub');
  fillCountries(); renderSettings(); renderMode(); renderScope(); renderInterests(); renderCampus(); if (typeof renderTicker === 'function') renderTicker(); if (typeof renderCampusBannerCaption === 'function') renderCampusBannerCaption(); if (typeof renderReviews === 'function') renderReviews();
}

let blocked = store.get('blocked', []);
let blockedInfo = store.get('blockedInfo', []);
function addBlock(info) {
  if (!info || !info.peerId) return;
  if (!blocked.includes(info.peerId)) blocked.push(info.peerId);
  store.set('blocked', blocked);
  if (!blockedInfo.some(b => b.id === info.peerId)) {
    blockedInfo.unshift({ id: info.peerId, codename: info.codename || info.nickname || 'Stranger',
      avatar: info.avatar || '🙂', at: Date.now() });
    blockedInfo = blockedInfo.slice(0, 200);
    store.set('blockedInfo', blockedInfo);
  }
}
function renderBlockList() {
  const box = $('blockList'); if (!box) return;
  // migrate old id-only blocks so they still show
  const known = new Set(blockedInfo.map(b => b.id));
  const items = [...blockedInfo,
    ...blocked.filter(id => !known.has(id)).map(id => ({ id, codename: 'Stranger', avatar: '🙂', at: 0 }))];
  if (!items.length) { box.innerHTML = ''; const d = document.createElement('p');
    d.className = 'small'; d.textContent = t('blockListEmpty'); box.appendChild(d); return; }
  box.innerHTML = '';
  items.forEach(b => {
    const row = document.createElement('div'); row.className = 'blockItem';
    const grow = document.createElement('div'); grow.className = 'grow';
    const name = document.createElement('b'); name.textContent = (b.avatar || '🙂') + ' ' + (b.codename || 'Stranger');
    const when = document.createElement('div'); when.className = 'small';
    when.textContent = b.at ? t('blockedOn', { date: new Date(b.at).toLocaleDateString() }) : '';
    grow.append(name, when);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ghost';
    btn.textContent = t('unblock');
    btn.onclick = () => {
      blocked = blocked.filter(id => id !== b.id); store.set('blocked', blocked);
      blockedInfo = blockedInfo.filter(x => x.id !== b.id); store.set('blockedInfo', blockedInfo);
      renderBlockList();
    };
    row.append(grow, btn); box.appendChild(row);
  });
}
let friends = store.get('friends', []);
let history = store.get('history', []).filter(h => Date.now() - h.at < 7 * 24 * 3600 * 1000);
let passport = store.get('passport', []);

let ws = null, myId = '', detectedCountry = '', peer = null, chatLog = [], keepMine = false, keepTheirs = false;
let pc = null, localStream = null, callKind = null, pendingCallKind = null, inCall = false;
let currentMode = 'text', voiceStartAt = 0, findStartAt = 0, findTimerInt = null, voiceTimerInt = null;
let lastVoicePeer = null, ratingStars = 0, ratingTags = new Set(), ratingSent = false, ratingTimer = null;
const fmtTime = ms => { const sec = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };
function isInAppBrowser() { return /FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(navigator.userAgent || ''); }
function renderMode() {
  const voice = settings.mode === 'voice';
  $('modeTextBtn').classList.toggle('active', !voice);
  $('modeVoiceBtn').classList.toggle('active', voice);
  $('modeNote').textContent = t(voice ? 'modeNoteVoice' : 'modeNoteText');
  $('inAppBanner').hidden = !(voice && isInAppBrowser());
}
function prefLabel() {
  if (settings.campus) return t('prefCampus');
  if (settings.district) return '📍 ' + (settings.upazila ? settings.upazila + ', ' : '') + settings.district;
  return settings.scope === 'bd' ? t('prefBd') : t('prefWhole');
}
function renderScope() {
  const bd = settings.scope === 'bd' || !!settings.district;
  $('scopeWorldBtn').classList.toggle('active', !bd);
  $('scopeBdBtn').classList.toggle('active', bd);
}
const PRESET_INTERESTS = [['music','🎵','intMusic'],['sports','⚽','intSports'],['movies','🎬','intMovies'],['books','📚','intBooks'],['travel','✈️','intTravel'],['tech','💻','intTech'],['study','🎓','intStudy'],['food','🍲','intFood']];
function interestLabel(tag) {
  const preset = PRESET_INTERESTS.find(x => x[0] === tag);
  return preset ? preset[1] + ' ' + t(preset[2]) : '✨ ' + tag;
}
function renderInterests() {
  const box = $('interestChips'); if (!box) return;
  if (!Array.isArray(settings.interests)) settings.interests = [];
  box.innerHTML = '';
  const tags = [...PRESET_INTERESTS.map(x => x[0]),
    ...settings.interests.filter(tag => !PRESET_INTERESTS.some(x => x[0] === tag))];
  tags.forEach(tag => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'interestChip' + (settings.interests.includes(tag) ? ' active' : '');
    b.textContent = interestLabel(tag);
    b.onclick = () => {
      if (settings.interests.includes(tag)) settings.interests = settings.interests.filter(x => x !== tag);
      else if (settings.interests.length < 8) settings.interests.push(tag);
      saveSettings(); renderInterests();
    };
    box.appendChild(b);
  });
}

/* ---------- campus dynamic banner ----------
   Real Sreepur Government College photos in public/campus/ (uploaded by
   the developer). The illustrated scene stays as a fallback if an image
   path is ever cleared. */
const CAMPUS_SLIDES = [
  { scene:'building', caption:'slideBuilding', img:'campus/building.jpg' },
  { scene:'gate', caption:'slideGate', img:'campus/gate.jpg' },
  { scene:'field', caption:'slideField', img:'campus/field.jpg' },
  { scene:'field', caption:'slideField', img:'campus/field-sky.jpg' },
  { scene:'field', caption:'slideField', img:'campus/field-text.jpg' }
];
function campusSceneSvg(kind){
  const sky='<rect width="800" height="410" fill="#8ec9e8"/><circle cx="690" cy="62" r="34" fill="#ffd95e"/><ellipse cx="150" cy="62" rx="78" ry="24" fill="#ffffffcc"/><ellipse cx="430" cy="44" rx="62" ry="19" fill="#ffffffb3"/>';
  const ground='<rect y="320" width="800" height="90" fill="#58a05c"/><rect y="320" width="800" height="14" fill="#6db56f"/>';
  const tree=(x,s)=>`<g transform="translate(${x},0) scale(${s})"><rect x="-7" y="238" width="14" height="92" fill="#7a4a28"/><circle cx="0" cy="205" r="58" fill="#2f7d3c"/><circle cx="-42" cy="232" r="38" fill="#3c9950"/><circle cx="42" cy="232" r="38" fill="#35924a"/></g>`;
  const windows=(x,y,n)=>Array.from({length:n},(_,i)=>`<rect x="${x+i*46}" y="${y}" width="30" height="38" rx="4" fill="#dff3ff" stroke="#9db8c6"/>`).join('');
  let body='';
  if(kind==='building'){
    body=`<rect x="190" y="118" width="420" height="212" fill="#f4e7d3"/><rect x="170" y="96" width="460" height="30" rx="6" fill="#b5533c"/>
    <rect x="360" y="70" width="80" height="52" fill="#e8d7bd"/><polygon points="350,72 450,72 400,38" fill="#9c4630"/>
    ${windows(220,150,7)}${windows(220,218,7)}
    <rect x="372" y="258" width="56" height="72" rx="26" fill="#6b4429"/>
    <rect x="300" y="126" width="200" height="18" fill="#176b4d"/>
    <rect x="398" y="18" width="4" height="34" fill="#555"/><polygon points="402,18 438,27 402,38" fill="#006a4e"/><circle cx="414" cy="28" r="7" fill="#f42a41"/>
    ${tree(105,1)}${tree(700,.9)}<polygon points="372,410 428,410 414,330 386,330" fill="#d9c9a8"/>`;
  }else if(kind==='gate'){
    body=`<rect x="250" y="150" width="34" height="180" fill="#c46a4a"/><rect x="516" y="150" width="34" height="180" fill="#c46a4a"/>
    <rect x="228" y="116" width="344" height="42" rx="8" fill="#176b4d"/><rect x="330" y="128" width="140" height="18" rx="4" fill="#ffffff55"/>
    <path d="M284 330 V215 Q400 160 516 215 V330" fill="none" stroke="#8a5a3b" stroke-width="12"/>
    <g><rect x="78" y="205" width="110" height="125" fill="#f7f2e4"/><path d="M70 208 Q133 128 196 208Z" fill="#2e8b6e"/><rect x="126" y="118" width="14" height="46" fill="#e8dcc2"/><circle cx="133" cy="110" r="11" fill="#d9a441"/><rect x="112" y="262" width="42" height="68" rx="20" fill="#6b4429"/></g>
    ${tree(665,1.05)}<polygon points="330,410 470,410 430,330 370,330" fill="#d9c9a8"/>`;
  }else if(kind==='shaheed'){
    body=`<rect x="300" y="318" width="200" height="18" fill="#cfc4ae"/><rect x="325" y="300" width="150" height="18" fill="#e2d8c2"/>
    <polygon points="355,300 372,120 388,300" fill="#f2ead8"/><polygon points="392,300 400,86 412,300" fill="#ffffff"/>
    <polygon points="416,300 432,120 448,300" fill="#f2ead8"/><circle cx="402" cy="112" r="17" fill="#d93b3b"/>
    ${tree(120,1)}${tree(685,.95)}
    ${[250,300,500,545].map(x=>`<circle cx="${x}" cy="348" r="10" fill="#e5484d"/><circle cx="${x+18}" cy="356" r="8" fill="#ffb020"/>`).join('')}`;
  }else if(kind==='library'){
    body=`<rect x="120" y="160" width="330" height="170" fill="#efe0c8"/><polygon points="100,164 470,164 285,104" fill="#8c4a34"/>
    ${windows(155,195,5)}<rect x="258" y="258" width="54" height="72" rx="24" fill="#6b4429"/>
    <rect x="205" y="168" width="160" height="16" fill="#176b4d"/>
    <g transform="translate(620,0)"><rect x="-11" y="215" width="22" height="120" fill="#6e4426"/>
    <circle cx="0" cy="165" r="92" fill="#2f7d3c"/><circle cx="-70" cy="205" r="55" fill="#3c9950"/><circle cx="70" cy="205" r="55" fill="#35924a"/>
    ${[[-45,150],[25,125],[55,190],[-15,205],[0,165]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="9" fill="#ffb020"/>`).join('')}</g>
    <rect x="500" y="318" width="90" height="12" fill="#8a5a3b"/><rect x="512" y="330" width="10" height="24" fill="#6b4429"/><rect x="568" y="330" width="10" height="24" fill="#6b4429"/>`;
  }else{
    body=`<rect y="300" width="800" height="110" fill="#4c9a52"/>
    <ellipse cx="400" cy="362" rx="180" ry="34" fill="none" stroke="#ffffffcc" stroke-width="5"/>
    <line x1="400" y1="305" x2="400" y2="410" stroke="#ffffffcc" stroke-width="5"/>
    <rect x="330" y="338" width="140" height="26" fill="#d9c9a8"/><line x1="330" y1="351" x2="470" y2="351" stroke="#8a5a3b" stroke-width="4"/>
    <g stroke="#fff" stroke-width="7" fill="none"><path d="M70 330 V255 H180 V330"/><path d="M620 330 V255 H730 V330"/></g>
    <rect x="180" y="150" width="440" height="120" fill="#f4e7d3" opacity=".92"/><rect x="165" y="132" width="470" height="24" rx="5" fill="#b5533c"/>
    ${windows(220,182,7)}${tree(80,.8)}${tree(725,.8)}
    <circle cx="560" cy="378" r="15" fill="#fff"/><polygon points="560,366 570,376 564,388 553,388 549,376" fill="#333"/>`;
  }
  return `<svg viewBox="0 0 800 410" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sreepur Government College illustration">${sky}${ground}${body}</svg>`;
}
let campusSlide = 0, campusBannerTimer = null;
function renderCampusBannerCaption(){
  const el = $('campusBannerScene'); if (!el) return;
  el.textContent = t(CAMPUS_SLIDES[campusSlide].caption);
  document.querySelectorAll('#campusBannerDots button').forEach((d,i)=>d.classList.toggle('active', i===campusSlide));
}
function goCampusSlide(n){
  campusSlide = (n + CAMPUS_SLIDES.length) % CAMPUS_SLIDES.length;
  const track = $('campusBannerTrack'); if (track) track.style.transform = `translateX(-${campusSlide*100}%)`;
  renderCampusBannerCaption();
}
function restartCampusBanner(){
  clearInterval(campusBannerTimer);
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  campusBannerTimer = setInterval(()=>{ if (!document.hidden) goCampusSlide(campusSlide+1); }, 4000);
}
function initCampusBanner(){
  const banner = $('campusBanner'), track = $('campusBannerTrack'), dots = $('campusBannerDots');
  if (!banner || !track || track.children.length) return;
  CAMPUS_SLIDES.forEach((s,i)=>{
    const d = document.createElement('div'); d.className = 'campusBannerSlide';
    d.innerHTML = s.img ? `<img src="${s.img}" alt="শ্রীপুর সরকারি কলেজ">` : campusSceneSvg(s.scene);
    track.appendChild(d);
    const dot = document.createElement('button'); dot.type = 'button';
    dot.setAttribute('aria-label', 'Slide ' + (i+1));
    dot.onclick = e => { e.stopPropagation(); goCampusSlide(i); restartCampusBanner(); };
    dots.appendChild(dot);
  });
  $('campusBannerPrev').onclick = e => { e.stopPropagation(); goCampusSlide(campusSlide-1); restartCampusBanner(); };
  $('campusBannerNext').onclick = e => { e.stopPropagation(); goCampusSlide(campusSlide+1); restartCampusBanner(); };
  let startX = null;
  banner.addEventListener('pointerdown', e => { startX = e.clientX; clearInterval(campusBannerTimer); });
  banner.addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX; startX = null;
    if (Math.abs(dx) > 36) goCampusSlide(campusSlide + (dx < 0 ? 1 : -1));
    else if (!e.target.closest('button')) goCampusSlide(campusSlide + 1);
    restartCampusBanner();
  });
  banner.addEventListener('mouseenter', ()=>clearInterval(campusBannerTimer));
  banner.addEventListener('mouseleave', restartCampusBanner);
  goCampusSlide(0); restartCampusBanner();
}

/* ---------- campus mode: Sreepur Government College ---------- */
const PROGRAMS = [['','progAny'],['hsc','progHsc'],['honours','progHonours'],['degree','progDegree'],['masters','progMasters']];
const MOODS = [['study','moodStudy'],['adda','moodAdda'],['sad','moodSad'],['fun','moodFun'],['tired','moodTired'],['music','moodMusic']];
const programLabel = v => { const f = PROGRAMS.find(x => x[0] === v); return f ? t(f[1]) : v; };
const moodLabel = v => { const f = MOODS.find(x => x[0] === v); return f ? t(f[1]) : v; };
function campusBitsOf(msg) {
  if (!msg || !msg.campus) return '';
  return [msg.program ? programLabel(msg.program) : '', msg.department || '',
    msg.mood ? moodLabel(msg.mood) : ''].filter(Boolean).join(' · ');
}
function renderCampus() {
  const card = $('campusCard'); if (!card) return;
  card.classList.toggle('active', !!settings.campus);
  document.body.classList.toggle('campus-view', !!settings.campus);
  const landing = $('campusLanding'); if (landing) landing.hidden = !settings.campus;
  document.querySelectorAll('.campusNavOnly').forEach(b => b.hidden = !settings.campus);
  const navCampus = $('navCampusBtn'); if (navCampus) navCampus.hidden = !!settings.campus;
  if (settings.campus) { requestStats(); renderOverviewSaved(); }
  $('campusToggleBtn').textContent = t(settings.campus ? 'campusExit' : 'campusEnter');
  $('campusOptions').hidden = !settings.campus;
  const pc = $('programChips'); pc.innerHTML = '';
  PROGRAMS.forEach(([v, key]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'interestChip' + ((settings.program || '') === v ? ' active' : '');
    b.textContent = t(key);
    b.onclick = () => { settings.program = v; saveSettings(); renderCampus(); };
    pc.appendChild(b);
  });
  const mc = $('moodChips'); mc.innerHTML = '';
  MOODS.forEach(([v, key]) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'interestChip' + (settings.mood === v ? ' active' : '');
    b.textContent = t(key);
    b.onclick = () => { settings.mood = settings.mood === v ? '' : v; saveSettings(); renderCampus(); };
    mc.appendChild(b);
  });
  const dept = $('departmentInput');
  if (dept && document.activeElement !== dept) dept.value = settings.department || '';
  const st = $('speedToggle'); if (st) st.checked = !!settings.speed;
}
/* Safety: detect personal-detail requests (BN/EN) and risky sharing. */
const ASK_PATTERNS = [
  /what('?s| is) (ur|your) name/i, /your (phone|mobile|whatsapp|facebook|insta|address)/i,
  /(phone|mobile|whatsapp) number/i, /where do you live/i, /send (me )?(your )?(number|pic|photo)/i,
  /তোমার নাম|আপনার নাম|নাম (কি|কী)|নম্বর (দাও|দিন|টা)|ফোন নম্বর|মোবাইল নম্বর|ঠিকানা|কোথায় থাকো|কোথায় থাকেন|ফেসবুক আইডি|হোয়াটসঅ্যাপ|ছবি (দাও|পাঠাও)/
];
const asksPersonal = text => ASK_PATTERNS.some(re => re.test(String(text || '')));
function containsLink(text) {
  const s = String(text || '');
  return /(https?:\/\/|www\.)\S+/i.test(s) ||
    /\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/i.test(s) ||
    /\b[a-z0-9][a-z0-9-]*\.(com|net|org|io|xyz|top|click|link|online|site|info|me|co|app|dev|gg|tv|bd|live|store|shop|fun|club|pro|biz|cc|ly|gl|be)\b/i.test(s) ||
    /\b[a-z0-9-]+\s*(\(dot\)|\bdot\b)\s*(com|net|org|io|xyz|online|site)\b/i.test(s);
}
function looksLikePhone(text) {
  const digits = String(text || '').replace(/[^\d\u09E6-\u09EF]/g, '');
  return digits.length >= 7;
}
function looksLikePhoneOrLink(text) { return containsLink(text) || looksLikePhone(text); }
let safetyWarnedFor = null;
function maybeSafetyWarn(text, voice) {
  if (!peer || peer.isAI || safetyWarnedFor === peer.peerId) return;
  if (!asksPersonal(text)) return;
  safetyWarnedFor = peer.peerId;
  if (voice) { const d = document.createElement('div'); d.className = 'sys warn'; d.textContent = t('safetyAsk');
    $('voiceMessages').appendChild(d); $('voiceMessages').scrollTop = $('voiceMessages').scrollHeight; }
  else { const d = document.createElement('div'); d.className = 'sys warn'; d.textContent = t('safetyAsk');
    $('messages').appendChild(d); scrollDown(); }
}
let msgSeq = 0;
const nextMsgId = () => 'm' + Date.now().toString(36) + '-' + (++msgSeq);
function markSeen(id) {
  if (!id) return;
  document.querySelectorAll('[data-msg-id="' + CSS.escape(id) + '"] .seenMark')
    .forEach(el => { el.textContent = ' ✓✓ ' + t('seen'); });
}
function showVoiceState(state) {
  $('voiceFinding').hidden = state !== 'finding';
  $('voiceCall').hidden = state !== 'call';
  $('voiceEnded').hidden = state !== 'ended';
}
function startFindTimer() {
  findStartAt = Date.now(); $('findTimer').textContent = '00:00'; $('findPref').textContent = prefLabel();
  clearInterval(findTimerInt);
  findTimerInt = setInterval(() => { $('findTimer').textContent = fmtTime(Date.now() - findStartAt); }, 500);
}
function stopFindTimer() { clearInterval(findTimerInt); }
function voiceBubble(text, mine, id) {
  const d = document.createElement('div'); d.className = 'bubble ' + (mine ? 'me' : 'them'); d.textContent = text;
  d.dataset.text = text;
  if (id) d.dataset.msgId = id;
  if (mine && id) { const sm = document.createElement('span'); sm.className = 'seenMark'; d.appendChild(sm); }
  $('voiceMessages').appendChild(d); $('voiceMessages').scrollTop = $('voiceMessages').scrollHeight;
  if (!mine) maybeTranslate(d, text);
  chatLog.push({ from: mine ? 'me' : 'them', text, at: Date.now() });
}
function resetRating() {
  ratingStars = 0; ratingTags = new Set(); ratingSent = false;
  document.querySelectorAll('#stars button').forEach(b => b.textContent = '☆');
  document.querySelectorAll('#ratingTags button').forEach(b => b.classList.remove('active'));
  $('ratingThanks').hidden = true;
  const rc = $('reviewComment'); if (rc) rc.value = '';
  const rs = $('reviewStatus'); if (rs) rs.hidden = true;
}
async function submitReview() {
  if (ratingSent) return true;
  const status = $('reviewStatus');
  if (!ratingStars) { status.hidden = false; status.textContent = t('reviewNeedStars'); return false; }
  try {
    const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stars: ratingStars, tags: [...ratingTags],
        comment: $('reviewComment').value.trim(),
        codename: (lastVoicePeer && lastVoicePeer.selfCodename) || 'Stranger',
        avatar: (lastVoicePeer && lastVoicePeer.selfAvatar) || '🙂',
        hue: (lastVoicePeer && lastVoicePeer.hue) || 40 }) });
    if (r.status === 429) { status.hidden = false; status.textContent = t('reviewRate'); return false; }
    if (!r.ok) { status.hidden = false; status.textContent = t('reviewRejected'); return false; }
    ratingSent = true; status.hidden = true; $('ratingThanks').hidden = false;
    loadReviews();
    return true;
  } catch { status.hidden = false; status.textContent = t('reviewFail'); return false; }
}
function queueRating() { /* rating submits via button / leaving the screen */ }
function showVoiceEnded() {
  stopFindTimer(); clearInterval(voiceTimerInt);
  const dur = voiceStartAt ? Date.now() - voiceStartAt : 0;
  if (lastVoicePeer) {
    $('endedAvatar').textContent = lastVoicePeer.avatar || '🙂';
    $('endedAvatar').style.background = `linear-gradient(135deg,hsl(${lastVoicePeer.hue || 40} 80% 62%),hsl(${((lastVoicePeer.hue || 40) + 70) % 360} 75% 45%))`;
    $('endedText').textContent = t('endedWith', { name: lastVoicePeer.codename || lastVoicePeer.nickname || 'Stranger', time: fmtTime(dur) });
  } else $('endedText').textContent = '';
  resetRating(); showVoiceState('ended'); show('voice');
}
async function startVoiceCall(msg) {
  lastVoicePeer = msg; voiceStartAt = Date.now();
  stopFindTimer(); show('voice'); showVoiceState('call');
  $('voiceAvatar').textContent = msg.avatar || '🙂';
  $('voiceAvatar').style.background = `linear-gradient(135deg,hsl(${msg.hue || 40} 80% 62%),hsl(${((msg.hue || 40) + 70) % 360} 75% 45%))`;
  $('voiceName').textContent = msg.codename || msg.nickname || 'Stranger';
  $('voiceArea').textContent = (msg.campus ? t('campusPeer') + (campusBitsOf(msg) ? ' · ' + campusBitsOf(msg) : '') + ' · ' : '') + (msg.district ? '📍 ' + (msg.upazila ? msg.upazila + ', ' : '') + msg.district + ' · ' : '') +
    (msg.country ? flag(msg.country) + ' ' + countryName(msg.country) : '') +
    (msg.selfCodename ? ' · ' + t('youAreCode', { name: (msg.selfAvatar || '') + ' ' + msg.selfCodename }) : '') +
    (msg.sharedInterests && msg.sharedInterests.length ? ' · ' + t('sharedInterest', { list: msg.sharedInterests.map(interestLabel).join(', ') }) : '');
  $('voiceStatus').textContent = t('connectingVoice');
  $('voiceMessages').innerHTML = ''; $('voiceTextBox').hidden = true;
  $('voiceKeepBtn').classList.remove('active'); $('voiceMuteBtn').textContent = '🎙️';
  $('voiceTimer').textContent = '00:00';
  clearInterval(voiceTimerInt);
  voiceTimerInt = setInterval(() => { $('voiceTimer').textContent = fmtTime(Date.now() - voiceStartAt); }, 500);
  beep();
  if (msg.speedChat) startSpeedTimer();
  callKind = 'audio';
  await startPeer(!!msg.initiator, true);
}

function saveSettings() { store.set('settings', settings); }
function beep() {
  if (!settings.sounds) return;
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.value = 0.06; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.15); } catch {}
}
function show(view) {
  document.body.dataset.view = view;
  ['home', 'chat', 'voice', 'friends', 'history', 'settings', 'saved', 'group'].forEach(v => $('view-' + v).hidden = v !== view);
  $('tabs').hidden = view === 'home';
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === view));
  if (view === 'friends') renderFriends();
  if (view === 'history') renderHistory();
  if (view === 'settings') renderSettings();
  if (view === 'saved') renderSaved();
  if (view === 'home') { requestStats(); renderOverviewSaved(); }
  document.querySelectorAll('#bottomNav button').forEach(b => b.classList.toggle('active', b.dataset.nav === view));
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => show(t.dataset.tab));

function fillCountries() {
  $('countrySelect').innerHTML = COUNTRIES.map(([c, n]) => `<option value="${c}">${flag(c)} ${n}</option>`).join('');
  $('countrySelect').value = settings.country;
  $('meetSelect').innerHTML = '<option value="anyone">' + t('anyone') + '</option>' + COUNTRIES.map(([c, n]) => `<option value="${c}">${flag(c)} ${n} ${t('only')}</option>`).join('');
  $('nickname').value = settings.nickname || '';
  fillAreas();
}
/* Bangladesh district/upazila (optional local preference).
   Default '' = whole world. Data: bd-areas.js (64 districts). */
function fillAreas() {
  const areas = (typeof BD_AREAS !== 'undefined') ? BD_AREAS : [];
  $('districtSelect').innerHTML = '<option value="">' + t('wholeWorld') + '</option>' +
    areas.map(([bn, en]) => `<option value="${bn}">${bn} (${en})</option>`).join('');
  $('districtSelect').value = settings.district || '';
  fillUpazilas();
}
function fillUpazilas() {
  const areas = (typeof BD_AREAS !== 'undefined') ? BD_AREAS : [];
  const d = areas.find(a => a[0] === settings.district);
  $('upazilaField').hidden = !d;
  $('upazilaSelect').innerHTML = '<option value="">' + t('anyUpazila') + '</option>' +
    (d ? d[2].map(([bn, en]) => `<option value="${bn}">${bn} (${en})</option>`).join('') : '');
  $('upazilaSelect').value = d ? (settings.upazila || '') : '';
  if (!d) settings.upazila = '';
}
function applyTheme() { document.body.classList.toggle('light', !settings.darkMode); }

function sysMsg(text) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = text; $('messages').appendChild(d); scrollDown(); }
/* ---------- Bangla <-> English auto-translation (free, no key) ----------
   Incoming messages in the other language get a translation under the
   original. Uses MyMemory's free API from the browser, with cache; on any
   failure only the original is shown. Toggle: 🌐 button in chat header. */
const translateCache = new Map();
function detectLang(text) {
  const t = String(text || '');
  if (/[\u0980-\u09FF]/.test(t)) return 'bn';
  if (/[A-Za-z]{2,}/.test(t)) return 'en';
  return '';
}
async function translateText(text, from, to) {
  const key = from + '|' + to + '|' + text;
  if (translateCache.has(key)) return translateCache.get(key);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const url = 'https://api.mymemory.translated.net/get?q=' +
      encodeURIComponent(text.slice(0, 500)) + '&langpair=' + from + '|' + to;
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return '';
    const data = await r.json();
    const out = (data && data.responseData && data.responseData.translatedText || '').trim();
    const clean = (!out || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(out) ||
      out.toLowerCase() === text.trim().toLowerCase()) ? '' : out;
    translateCache.set(key, clean);
    return clean;
  } catch { return ''; }
  finally { clearTimeout(timer); }
}
function maybeTranslate(el, text) {
  if (!el || settings.translate === false) return;
  if (el.querySelector('.translation')) return;
  const from = detectLang(text);
  const to = lang === 'bn' ? 'bn' : 'en';
  if (!from || from === to) return;
  translateText(text, from, to).then(out => {
    if (!out || settings.translate === false || el.querySelector('.translation')) return;
    const d = document.createElement('div');
    d.className = 'translation'; d.textContent = '🌐 ' + out;
    el.appendChild(d); scrollDown();
  });
}
let lastAnnouncement = '';
function renderTicker() {
  const track = $('tickerTrack'); if (!track) return;
  const parts = [];
  if (lastAnnouncement) parts.push('📣 ' + lastAnnouncement);
  parts.push(t('tickerText'));
  track.textContent = parts.join('  ✦  ') + '  ✦  ';
}
function renderSiteState(st) {
  if (!st) return;
  lastAnnouncement = st.announcement || '';
  renderTicker();
  const a = $('announceBanner');
  if (a) { a.hidden = !st.announcement; a.textContent = st.announcement ? '📣 ' + st.announcement : ''; }
  const m = $('maintenanceBanner');
  if (m) { m.hidden = !st.maintenance;
    m.textContent = st.maintenance ? (st.maintenanceMsg || t('maintenanceDefault')) : ''; }
}
function renderTranslateBtn() {
  const b = $('translateBtn'); if (!b) return;
  b.classList.toggle('active', settings.translate !== false);
  b.title = t('translateToggle');
}
function bubble(text, mine, id) {
  const d = document.createElement('div'); d.className = 'bubble ' + (mine ? 'me' : 'them'); d.textContent = text;
  d.dataset.text = text;
  if (id) d.dataset.msgId = id;
  if (mine && id) { const sm = document.createElement('span'); sm.className = 'seenMark'; d.appendChild(sm); }
  $('messages').appendChild(d); scrollDown();
  chatLog.push({ from: mine ? 'me' : 'them', text, at: Date.now() });
  if (!mine) maybeTranslate(d, text);
  return d;
}
function scrollDown() { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
function setChatEnabled(on, isAI) {
  ['msgInput', 'sendBtn'].forEach(id => $(id).disabled = !on);
  // calls / keep-in-touch / report are for humans only, not the AI friend
  ['audioBtn', 'videoBtn', 'keepBtn', 'reportBtn'].forEach(id => $(id).disabled = !on || !!isAI);
}
let aiBannerTimer = null;
function hideAiBanner() { clearInterval(aiBannerTimer); $('aiBanner').hidden = true; }
function showAiBanner(seconds) {
  let n = seconds;
  const render = () => { $('aiBannerText').textContent = t('humanArrived', { n }); $('aiStayBtn').textContent = t('stayWithAi'); };
  render(); $('aiBanner').hidden = false; beep();
  clearInterval(aiBannerTimer);
  aiBannerTimer = setInterval(() => { n--; if (n <= 0) hideAiBanner(); else render(); }, 1000);
}

let transferBannerTimer = null;
function hideTransferBanner() { clearInterval(transferBannerTimer); const b = $('transferBanner'); if (b) b.hidden = true; }
function showTransferBanner(seconds) {
  let n = seconds;
  const render = () => { $('transferBannerText').textContent = t('campusFallbackNotice', { n }); $('campusStayBtn').textContent = t('campusStayBtn'); };
  render(); $('transferBanner').hidden = false; beep();
  clearInterval(transferBannerTimer);
  transferBannerTimer = setInterval(() => { n--; if (n <= 0) hideTransferBanner(); else render(); }, 1000);
}

function connect() {
  return new Promise((resolve, reject) => {
    if (ws && ws.readyState === 1) return resolve();
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(proto + '//' + location.host);
    ws.onopen = () => resolve();
    ws.onerror = reject;
    ws.onmessage = ev => { try { onServer(JSON.parse(ev.data)); } catch {} };
    ws.onclose = () => { if (peer) sysMsg(t('connLost')); };
    setInterval(() => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' })); }, 25000);
  });
}
function sendWs(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

async function findStranger(modeOverride) {
  await connect();
  currentMode = modeOverride || settings.mode || 'text';
  peer = null; chatLog = []; keepMine = keepTheirs = false; endCallLocal(false); hideAiBanner(); hideTransferBanner(); stopSpeedTimer();
  if (currentMode === 'voice') {
    show('voice'); showVoiceState('finding');
    $('voiceAiOffer').hidden = true;
    startFindTimer();
  } else {
    show('chat');
    $('messages').innerHTML = ''; $('gameBox').hidden = true; $('gameMenu').hidden = true;
    $('peerTitle').textContent = t('finding'); $('peerSub').textContent = t('notStored'); setChatEnabled(false);
    sysMsg(t('looking'));
  }
  sendWs({ type: 'find', nickname: settings.nickname, country: settings.country, showCountry: settings.showCountry, meet: settings.meet, blocked, district: settings.campus ? '' : (settings.district || ''), upazila: settings.campus ? '' : (settings.upazila || ''), scope: settings.campus ? 'bd' : (settings.district ? 'bd' : (settings.scope || 'world')), fallbackScope: settings.scope === 'bd' ? 'bd' : 'world', interests: settings.interests || [], campus: !!settings.campus, program: settings.program || '', department: settings.department || '', mood: settings.mood || '', speed: !!settings.speed, lang, mode: currentMode });
}

function saveChatToHistory() {
  if (!settings.saveHistory || !peer || peer.isAI || chatLog.length === 0) return;
  history.unshift({ at: Date.now(), country: peer.country || '', nickname: peer.nickname || 'Stranger', messages: chatLog.slice(-60) });
  history = history.slice(0, 50); store.set('history', history);
}
function maybeFriend() {
  if (keepMine && keepTheirs && peer && !friends.some(f => f.peerId === peer.peerId)) {
    friends.unshift({ peerId: peer.peerId, nickname: peer.nickname || 'Stranger', country: peer.country || '', at: Date.now() });
    store.set('friends', friends);
    sysMsg(t('keepBoth'));
  }
}

function onServer(msg) {
  if (typeof msg.online === 'number') renderOnline(msg.online);
  if (msg.stats) renderOverview(msg.stats);
  switch (msg.type) {
    case 'site_state': renderSiteState(msg); break;
    case 'maintenance': renderSiteState({ maintenance: true, maintenanceMsg: msg.text || '' }); show('home'); break;
    case 'restricted': { const mins = Math.max(1, Math.ceil((msg.retrySeconds || 60) / 60));
      linkRestrictUntilClient = Date.now() + (msg.retrySeconds || 60) * 1000;
      const note = t(msg.reason === 'reports' ? 'restrictedReports' : msg.reason === 'link' ? 'restrictedLink' : 'restrictedAdmin', { n: mins });
      if (!$('view-group').hidden) groupSys(note); else sysMsg(note); break; }
    case 'unrestricted': linkRestrictUntilClient = 0; sysMsg(t('unrestricted')); break;
    case 'admin_ended': peer = null; setChatEnabled(false); sysMsg(t('adminEnded')); break;
    case 'admin_disconnected': peer = null; setChatEnabled(false); sysMsg(t('adminDisconnected')); show('home'); break;
    case 'group_clear': { const box = $('groupMessages'); if (box) box.innerHTML = ''; groupSys(t('groupCleared')); break; }
    case 'hello': if (msg.siteState) renderSiteState(msg.siteState); myId = msg.id; detectedCountry = msg.detectedCountry || ''; if (detectedCountry) { settings.country = detectedCountry; $('countrySelect').value = detectedCountry; } break;
    case 'waiting': if (currentMode !== 'voice') $('peerTitle').textContent = t('waiting'); break;
    case 'voice_ai_offer': if (currentMode === 'voice' && !peer) $('voiceAiOffer').hidden = false; break;
    case 'rating_ok': $('ratingThanks').hidden = false; break;
    case 'voice_ended': break;
    case 'ai_matched': {
      peer = msg; chatLog = []; keepMine = keepTheirs = false;
      $('peerTitle').innerHTML = '';
      const titleSpan = document.createElement('span'); titleSpan.textContent = t('aiTitle') + ' ';
      const badge = document.createElement('span'); badge.className = 'ai-badge'; badge.textContent = 'AI';
      $('peerTitle').append(titleSpan, badge);
      $('peerSub').textContent = t('aiSub');
      $('messages').innerHTML = '';
      sysMsg(t('aiNotice'));
      setChatEnabled(true, true); beep();
      $('msgInput').focus();
      break;
    }
    case 'human_arrived': showAiBanner(msg.seconds || 3); break;
    case 'human_arrived_cancelled': hideAiBanner(); break;
    case 'ai_stay_ok': hideAiBanner(); break;
    case 'campus_fallback_offer': showTransferBanner(msg.seconds || 5); break;
    case 'campus_fallback_cancelled': hideTransferBanner(); break;
    case 'link_blocked': {
      if (msg.restricted && msg.retrySeconds) linkRestrictUntilClient = Date.now() + msg.retrySeconds * 1000;
      const mins = Math.max(1, Math.ceil((msg.retrySeconds || 60) / 60));
      const note = msg.restricted ? t('linkRestricted', { n: mins }) : t('linkBlocked');
      if (!$('view-group').hidden) groupSys(note); else sysMsg(note);
      break;
    }
    case 'campus_stay_ok': hideTransferBanner(); sysMsg(t('campusStaying')); break;
    case 'campus_transferred': hideTransferBanner(); $('peerTitle').textContent = t('waiting'); sysMsg(t(msg.scope === 'bd' ? 'campusTransferredBd' : 'campusTransferred')); break;
    case 'matched': {
      myCode = ''; const cc = $('codeCreated'); if (cc) cc.hidden = true;
      peer = msg; chatLog = []; keepMine = keepTheirs = false; hideAiBanner(); hideTransferBanner();
      if (msg.mode === 'voice' || currentMode === 'voice') { currentMode = 'voice'; startVoiceCall(msg); break; }
      show('chat');
      const where = msg.campus ? t('campusPeer') : (msg.country ? `${flag(msg.country)} ${countryName(msg.country)}` : t('somewhere'));
      const area = msg.district ? ` · 📍 ${msg.upazila ? msg.upazila + ', ' : ''}${msg.district}` : '';
      $('peerTitle').textContent = `${where}${area} · ${msg.nickname || 'Stranger'}`;
      const cBits = campusBitsOf(msg);
      $('peerSub').textContent = (cBits ? cBits + ' · ' : '') + ((msg.sharedInterests && msg.sharedInterests.length)
        ? t('sharedInterest', { list: msg.sharedInterests.map(interestLabel).join(', ') }) + ' · ' + t('notStored')
        : t('notStored'));
      $('messages').innerHTML = '';
      if (msg.speedChat) startSpeedTimer();
      if (msg.fallback) sysMsg(msg.country
        ? t('campusFallbackMatched', { flag: flag(msg.country), country: countryName(msg.country) })
        : t('campusTransferred'));
      sysMsg(t('matched', { where }));
      setChatEnabled(true); beep();
      if (msg.country && !passport.includes(msg.country)) { passport.push(msg.country); store.set('passport', passport); }
      $('msgInput').focus();
      break;
    }
    case 'chat': {
      const inVoice = currentMode === 'voice' && peer && peer.mode === 'voice';
      if (inVoice) { $('voiceTextBox').hidden = false; voiceBubble(msg.text, false, msg.id); }
      else bubble(msg.text, false, msg.id);
      if (peer && !peer.isAI && msg.id) sendWs({ type: 'seen', id: msg.id });
      maybeSafetyWarn(msg.text, inVoice);
      beep(); break;
    }
    case 'seen': markSeen(msg.id); break;
    case 'typing': $('typing').textContent = peer && peer.isAI ? t('aiTyping') : t('typing'); $('typing').hidden = !msg.typing; break;
    case 'partner_left': {
      stopSpeedTimer(); saveChatToHistory(); endCallLocal(false); hideAiBanner(); hideTransferBanner();
      const wasVoice = currentMode === 'voice' && peer && peer.mode === 'voice';
      peer = null; setChatEnabled(false);
      if (wasVoice) showVoiceEnded();
      else { $('peerTitle').textContent = t('left'); sysMsg(t('leftMsg')); }
      break;
    }
    case 'reported': if (currentMode === 'voice') showVoiceEnded(); else sysMsg(t('reported')); break;
    case 'blocked': if (currentMode === 'voice') showVoiceEnded(); else sysMsg(t('blocked')); break;
    case 'keep_in_touch': keepTheirs = true; if (currentMode === 'voice') { $('voiceKeepBtn').classList.add('active'); voiceBubble(t('keepTheirs'), false); $('voiceTextBox').hidden = false; } else sysMsg(t('keepTheirs')); maybeFriend(); break;
    case 'game_invite': showModal(t('gameInvite', { game: gameName(msg.game) }), [
       [t('accept'), () => { sendWs({ type: 'game_accept', game: msg.game }); startGame(msg.game, false); }],
       [t('decline'), () => sendWs({ type: 'game_decline', game: msg.game })]]); break;
    case 'game_accept': startGame(msg.game, true); break;
    case 'game_decline': sysMsg(t('gameDeclined')); break;
    case 'game_move': onGameMove(msg.game, msg.move); break;
    case 'game_end': $('gameBox').hidden = true; sysMsg(t('gameEnded')); break;
    case 'call_request': {
      pendingCallKind = msg.kind;
      showModal(t('callReq', { kind: t(msg.kind === 'video' ? 'video' : 'audio') }), [
         [t('accept'), async () => { callKind = pendingCallKind; sendWs({ type: 'call_accept', kind: callKind }); await startPeer(false); }],
         [t('decline'), () => sendWs({ type: 'call_decline' })]]);
      beep(); break;
    }
    case 'call_accept': callKind = msg.kind; startPeer(true); break;
    case 'call_decline': sysMsg(t('callDeclined')); $('callBox').hidden = true; break;
    case 'call_end': endCallLocal(false); sysMsg(t('callEnded')); break;
    case 'signal': onSignal(msg.data); break;
    case 'sticker': {
      const inVoice = currentMode === 'voice' && peer && peer.mode === 'voice';
      if (inVoice) { $('voiceTextBox').hidden = false; voiceBubble(msg.emoji, false); }
      else stickerBubble(msg.emoji, false);
      beep(); break;
    }
    case 'icebreaker': {
      if (!msg.self) { sysMsg(t('icebreakerLabel')); bubble(msg.text, false); }
      beep(); break;
    }
    case 'speed_extend': showModal(t('speedExtendReq'), [
       [t('accept'), () => { sendWs({ type: 'speed_extend_accept' }); startSpeedTimer(); sysMsg(t('speedExtended')); }],
       [t('decline'), () => sendWs({ type: 'speed_extend_decline' })]]); break;
    case 'speed_extend_accept': startSpeedTimer(); sysMsg(t('speedExtended')); break;
    case 'speed_extend_decline': sysMsg(t('speedDeclined')); break;
    case 'stats': break;
    case 'code_created': {
      myCode = msg.code;
      $('codeCreated').hidden = false;
      $('codeDisplay').textContent = msg.code;
      const mins = Math.max(1, Math.round((msg.ttlMs || 600000) / 60000));
      $('codeExpiry').textContent = t('codeExpiresIn', { n: mins });
      codeStatus(t('codeWaiting'));
      break;
    }
    case 'code_expired': myCode = ''; $('codeCreated').hidden = true; codeStatus(t('codeExpired')); break;
    case 'code_cancelled': myCode = ''; $('codeCreated').hidden = true; codeStatus(t('codeCancelled')); break;
    case 'code_error': codeStatus(t(msg.reason === 'expired' ? 'codeExpired' : msg.reason === 'full' ? 'codeFull' : msg.reason === 'self' ? 'codeSelf' : 'codeNotFound')); break;
    case 'group_joined': {
      groupSelf = msg.self; show('group');
      $('groupInput').disabled = false; $('groupSendBtn').disabled = false;
      $('groupSub').textContent = t('groupYouAre', { name: (msg.self.avatar || '') + ' ' + msg.self.codename });
      groupSys(t('groupWarn'));
      break;
    }
    case 'group_left': groupSelf = null; show('home'); break;
    case 'group_presence': renderGroupMembers(msg); break;
    case 'group_msg': groupBubble(msg); beep(); break;
    case 'group_system': {
      if (msg.event === 'joined') groupSys(t('groupJoined', { name: (msg.avatar || '') + ' ' + msg.codename }));
      else if (msg.event === 'left') groupSys(t('groupLeft', { name: (msg.avatar || '') + ' ' + msg.codename }));
      else if (msg.event === 'slow') groupSys(t('groupSlow'));
      break;
    }
    case 'group_blocked': groupSys(t('groupBlockedMsg')); break;
    case 'group_reported': groupSys(t('groupReportedMsg')); break;
    case 'system': sysMsg(msg.text); break;
  }
}

/* ---------- modal ---------- */
function showModal(html, buttons) {
  $('modalCard').innerHTML = `<div>${html}</div><div class="choices"></div>`;
  const box = $('modalCard').querySelector('.choices');
  buttons.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('modal').hidden = true; fn && fn(); }; box.appendChild(b); });
  $('modal').hidden = false;
}

/* ---------- WebRTC consent call ---------- */
async function getMedia(kind) {
  return navigator.mediaDevices.getUserMedia(kind === 'video' ? { audio: true, video: { facingMode: 'user' } } : { audio: true, video: false });
}
async function startPeer(isCaller, voice) {
  try {
    localStream = await getMedia(voice ? 'audio' : callKind);
  } catch {
    if (voice) {
      sendWs({ type: 'voice_end' }); peer = null; clearInterval(voiceTimerInt);
      showModal(t('micDenied'), [[t('switchText'), async () => { settings.mode = 'text'; saveSettings(); renderMode(); try { await findStranger('text'); } catch {} }], [t('cancel'), () => { show('home'); }]]);
    } else { sysMsg(t('noMedia')); sendWs({ type: 'call_end' }); }
    return;
  }
  if (voice) { $('voiceStatus').textContent = t('connectingVoice'); }
  else {
    $('callBox').hidden = false;
    $('localVideo').srcObject = localStream;
    $('localVideo').style.display = callKind === 'video' ? 'block' : 'none';
    $('remoteVideo').style.display = callKind === 'video' ? 'block' : 'none';
    $('callStatus').textContent = t('connecting', { kind: t(callKind === 'video' ? 'video' : 'audio') });
  }
  pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
  pc.ontrack = ev => {
    if (voice) { $('remoteAudio').srcObject = ev.streams[0]; $('voiceStatus').textContent = t('connectedVoice'); }
    else { $('remoteVideo').srcObject = ev.streams[0]; $('callStatus').textContent = t('connected', { kind: t(callKind === 'video' ? 'video' : 'audio') }); }
    inCall = true;
  };
  pc.onicecandidate = ev => { if (ev.candidate) sendWs({ type: 'signal', data: { candidate: ev.candidate } }); };
  pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(pc.connectionState) && inCall) { if (!voice) sysMsg('Call connection ended.'); endCallLocal(false); } };
  if (isCaller) {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendWs({ type: 'signal', data: { sdp: pc.localDescription } });
  }
}
async function onSignal(data) {
  if (!data) return;
  if (!pc) await startPeer(false, currentMode === 'voice' && peer && peer.mode === 'voice');
  if (!pc) return;
  if (data.sdp) {
    await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
    if (data.sdp.type === 'offer') {
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendWs({ type: 'signal', data: { sdp: pc.localDescription } });
    }
  } else if (data.candidate) {
    try { await pc.addIceCandidate(new RTCIceCandidate(data.candidate)); } catch {}
  }
}
function endCallLocal(notify) {
  if (notify) sendWs({ type: 'call_end' });
  inCall = false;
  if (pc) { try { pc.close(); } catch {} pc = null; }
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  $('callBox').hidden = true;
  $('remoteVideo').srcObject = null; $('localVideo').srcObject = null;
  const ra = $('remoteAudio'); if (ra) ra.srcObject = null;
}

/* ---------- games ---------- */
const gameName = g => ({ ttt: 'Tic-tac-toe', rps: 'Rock paper scissors', wyr: 'Would you rather', thisorthat: 'This or that' }[g] || g);
let game = null;
const WYR = [['Live by the sea', 'Live in the mountains'], ['Always be 10 minutes early', 'Always be 10 minutes late'], ['Fly like a bird', 'Swim like a fish'], ['Tea forever', 'Coffee forever'], ['Travel the past', 'Travel the future']];
const TOT = [['Morning', 'Night'], ['City', 'Village'], ['Book', 'Movie'], ['Rain', 'Sunshine'], ['Cats', 'Dogs']];

function startGame(kind, iAmHost) {
  game = { kind, host: iAmHost, board: Array(9).fill(''), myMark: iAmHost ? 'X' : 'O', turn: iAmHost, myPick: null, theirPick: null, round: 0 };
  renderGame();
  sysMsg(t('gameStarted', { game: gameName(kind) }));
}
function renderGame() {
  const box = $('gameBox'); box.hidden = false;
  if (!game) { box.hidden = true; return; }
  if (game.kind === 'ttt') {
    box.innerHTML = `<b>Tic-tac-toe</b><div class="small">You are ${game.myMark}. ${game.turn ? 'Your turn' : 'Their turn'}</div>
      <div class="ttt">${game.board.map((c, i) => `<button data-i="${i}">${c}</button>`).join('')}</div>
      <button class="ghost" id="quitGame">${t('quitGame')}</button>`;
    box.querySelectorAll('.ttt button').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (!game.turn || game.board[i]) return;
      game.board[i] = game.myMark; game.turn = false;
      sendWs({ type: 'game_move', game: 'ttt', move: { i } });
      renderGame(); checkTtt();
    });
  } else if (game.kind === 'rps') {
    box.innerHTML = `<b>Rock paper scissors</b><div class="small">${game.myPick ? 'Waiting for them…' : 'Pick one'}</div>
      <div class="choices">${[['rock', '✊ Rock'], ['paper', '✋ Paper'], ['scissors', '✌️ Scissors']].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>
      <button class="ghost" id="quitGame">${t('quitGame')}</button>`;
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (game.myPick) return; game.myPick = b.dataset.v; sendWs({ type: 'game_move', game: 'rps', move: { pick: game.myPick } }); renderGame(); checkRps(); });
  } else {
    const list = game.kind === 'wyr' ? WYR : TOT;
    const q = list[game.round % list.length];
    box.innerHTML = `<b>${gameName(game.kind)}</b><div class="small">${game.myPick ? 'Waiting for them…' : 'Choose one'}</div>
      <div class="choices"><button data-v="0">${q[0]}</button><button data-v="1">${q[1]}</button></div>
      <button class="ghost" id="quitGame">${t('quitGame')}</button>`;
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (game.myPick !== null && game.myPick !== undefined && game.picked) return; game.myPick = +b.dataset.v; game.picked = true; sendWs({ type: 'game_move', game: game.kind, move: { pick: game.myPick, round: game.round } }); renderGame(); checkChoice(); });
  }
  const q = $('quitGame'); if (q) q.onclick = () => { sendWs({ type: 'game_end', game: game.kind }); game = null; box.hidden = true; };
}
function winner(b) { const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]; for (const [a,c,d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(x => x) ? 'draw' : null; }
function checkTtt() { const w = winner(game.board); if (w) { sysMsg('🎮 Tic-tac-toe: ' + (w === 'draw' ? t('draw') : (w === game.myMark ? t('youWin') : t('theyWin')))); } }
function checkRps() {
  if (!game.myPick || !game.theirPick) return;
  const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  sysMsg(game.myPick === game.theirPick ? `🎮 Both picked ${game.myPick}: draw!` : beats[game.myPick] === game.theirPick ? `🎮 You: ${game.myPick}, them: ${game.theirPick}. You win! 🎉` : `🎮 You: ${game.myPick}, them: ${game.theirPick}. They win.`);
  game.myPick = game.theirPick = null; renderGame();
}
function checkChoice() {
  if (!game.picked || game.theirPick === null || game.theirPick === undefined) return;
  sysMsg(game.myPick === game.theirPick ? t('matchedChoice') : t('diffChoice'));
  game.round++; game.myPick = null; game.theirPick = null; game.picked = false; renderGame();
}
function onGameMove(kind, move) {
  if (!game || game.kind !== kind) startGame(kind, false);
  if (kind === 'ttt' && move && typeof move.i === 'number') { game.board[move.i] = game.myMark === 'X' ? 'O' : 'X'; game.turn = true; renderGame(); checkTtt(); }
  else if (kind === 'rps' && move) { game.theirPick = move.pick; checkRps(); }
  else if (move) { game.theirPick = move.pick; checkChoice(); }
}

/* ---------- lists ---------- */
function renderFriends() {
  $('friendsList').innerHTML = friends.length ? friends.map(f => `<div class="listitem">${flag(f.country)} <b>${escapeHtml(f.nickname)}</b> · ${countryName(f.country)}<div class="small">Kept in touch ${new Date(f.at).toLocaleDateString()}</div></div>`).join('') : '<p class="small">' + t('noFriends') + '</p>';
}
function renderHistory() {
  $('historyList').innerHTML = history.length ? history.map(h => `<div class="listitem">${flag(h.country)} <b>${escapeHtml(h.nickname)}</b> · ${new Date(h.at).toLocaleString()}<div class="small">${h.messages.slice(-3).map(m => escapeHtml((m.from === 'me' ? 'You: ' : 'Them: ') + m.text)).join('<br>')}</div></div>`).join('') : '<p class="small">' + t('noHistory') + '</p>';
}
function renderSettings() {
  $('meetSelect').value = settings.meet;
  $('showCountry').checked = settings.showCountry;
  $('saveHistory').checked = settings.saveHistory;
  $('sounds').checked = settings.sounds;
  $('darkMode').checked = settings.darkMode;
  $('passport').textContent = t('passportCount', { n: passport.length }) + ' ' + passport.map(flag).join(' ');
  renderBlockList();
}
const escapeHtml = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- wiring ---------- */
$('rulesToggle').onclick = e => { e.preventDefault(); e.stopPropagation(); const d = $('rulesDetails'); d.hidden = !d.hidden; $('rulesToggle').setAttribute('aria-expanded', String(!d.hidden)); };
$('startBtn').onclick = async () => {
  if (!ageOk()) return;
  settings.nickname = $('nickname').value.trim();
  settings.country = $('countrySelect').value;
  settings.district = $('districtSelect').value;
  if (settings.district) settings.scope = 'bd';
  settings.upazila = settings.district ? $('upazilaSelect').value : '';
  saveSettings();
  try { await findStranger(); } catch { sysMsg(t('couldNot')); }
};
function sendChatText(text, voice) {
  const id = nextMsgId();
  if (voice) voiceBubble(text, true, id); else bubble(text, true, id);
  sendWs({ type: 'chat', text, id });
}
let linkRestrictUntilClient = 0;
function linkRestrictedNow() { return Date.now() < linkRestrictUntilClient; }
function guardedSend(text, voice, done) {
  if (linkRestrictedNow()) { sysMsg(t('linkRestricted', { n: Math.max(1, Math.ceil((linkRestrictUntilClient - Date.now()) / 60000)) })); return; }
  if (containsLink(text)) { sysMsg(t('linkBlocked')); sendWs({ type: 'chat', text, id: nextMsgId() }); return; }
  if (peer && !peer.isAI && looksLikePhone(text)) {
    showModal(t('safetyShare'), [
      [t('sendAnyway'), () => { sendChatText(text, voice); done && done(); }],
      [t('editMsg'), null]]);
    return;
  }
  sendChatText(text, voice); done && done();
}
$('composer').onsubmit = e => {
  e.preventDefault();
  $('stickerPicker').hidden = true;
  const text = $('msgInput').value.trim(); if (!text || !peer) return;
  guardedSend(text, false, () => { $('msgInput').value = ''; sendWs({ type: 'typing', typing: false }); });
};
let typingTimer;
$('msgInput').addEventListener('input', () => { sendWs({ type: 'typing', typing: true }); clearTimeout(typingTimer); typingTimer = setTimeout(() => sendWs({ type: 'typing', typing: false }), 1200); });
$('skipBtn').onclick = async () => { saveChatToHistory(); endCallLocal(true); try { await findStranger('text'); } catch {} };
$('backBtn').onclick = () => { saveChatToHistory(); endCallLocal(true); sendWs({ type: 'stop' }); peer = null; show('home'); };
$('gameBtn').onclick = () => { $('gameMenu').hidden = !$('gameMenu').hidden; };
document.querySelectorAll('#gameMenu button').forEach(b => b.onclick = () => {
  $('gameMenu').hidden = true;
  if (!peer) { sysMsg(t('waitMatch')); return; }
  sendWs({ type: 'game_invite', game: b.dataset.game });
  sysMsg(t('invited', { game: gameName(b.dataset.game) }));
});
$('audioBtn').onclick = () => { if (peer) { sendWs({ type: 'call_request', kind: 'audio' }); sysMsg(t('callRequested', { kind: t('audio') })); } };
$('videoBtn').onclick = () => { if (peer) { sendWs({ type: 'call_request', kind: 'video' }); sysMsg(t('callRequested', { kind: t('video') })); } };
$('endCallBtn').onclick = () => { endCallLocal(true); sysMsg(t('callEnded')); };
$('muteBtn').onclick = () => { if (localStream) { const track = localStream.getAudioTracks()[0]; if (track) { track.enabled = !track.enabled; $('muteBtn').textContent = track.enabled ? t('mute') : t('unmute'); } } };
$('camBtn').onclick = () => { if (localStream) { const track = localStream.getVideoTracks()[0]; if (track) { track.enabled = !track.enabled; $('camBtn').textContent = track.enabled ? t('camOff') : t('camOn'); } } };
$('keepBtn').onclick = () => { keepMine = true; sendWs({ type: 'keep_in_touch' }); sysMsg(t('keepSent')); maybeFriend(); };
$('reportBtn').onclick = () => {
  if (!peer) return;
  showModal(t('reportQ'), [
     [t('report'), () => { addBlock(peer); saveChatToHistory(); endCallLocal(true); sendWs({ type: 'report' }); peer = null; setChatEnabled(false); }],
     [t('blockOnly'), () => { addBlock(peer); saveChatToHistory(); endCallLocal(true); sendWs({ type: 'block' }); peer = null; setChatEnabled(false); }],
     [t('cancel'), null]]);
};
$('shareBtn').onclick = async () => {
  const data = { title: 'HelloStranger', text: 'Chat with a random stranger. No sign-up!', url: location.href };
  try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(location.href); alert(t('linkCopied')); } } catch {}
};
$('clearHistory').onclick = () => { history = []; store.set('history', history); renderHistory(); };
$('backToChat').onclick = () => show(peer ? 'chat' : 'home');
$('districtSelect').onchange = e => { settings.district = e.target.value; settings.upazila = '';
  if (settings.district) settings.scope = 'bd';
  saveSettings(); fillUpazilas(); renderScope(); };
$('scopeWorldBtn').onclick = () => { settings.scope = 'world'; settings.district = ''; settings.upazila = '';
  saveSettings(); fillAreas(); renderScope(); };
$('scopeBdBtn').onclick = () => { settings.scope = 'bd'; saveSettings(); renderScope(); };
$('interestAddBtn').onclick = () => {
  const tag = $('interestInput').value.trim().toLowerCase().slice(0, 24);
  if (!tag) return;
  if (!Array.isArray(settings.interests)) settings.interests = [];
  if (!settings.interests.includes(tag) && settings.interests.length < 8) settings.interests.push(tag);
  $('interestInput').value = ''; saveSettings(); renderInterests();
};
$('upazilaSelect').onchange = e => { settings.upazila = e.target.value; saveSettings(); };
$('meetSelect').onchange = e => { settings.meet = e.target.value; saveSettings(); };
$('showCountry').onchange = e => { settings.showCountry = e.target.checked; saveSettings(); };
$('saveHistory').onchange = e => { settings.saveHistory = e.target.checked; saveSettings(); };
$('sounds').onchange = e => { settings.sounds = e.target.checked; saveSettings(); };
$('darkMode').onchange = e => { settings.darkMode = e.target.checked; saveSettings(); applyTheme(); };

/* ---------- voice mode wiring ---------- */
$('modeTextBtn').onclick = () => { settings.mode = 'text'; saveSettings(); renderMode(); };
$('modeVoiceBtn').onclick = () => { settings.mode = 'voice'; saveSettings(); renderMode(); };
$('openChromeBtn').onclick = () => {
  const url = location.href.replace(/^https?:\/\//, '');
  location.href = 'intent://' + url + '#Intent;scheme=https;package=com.android.chrome;end';
};
$('voiceCancelBtn').onclick = () => { stopFindTimer(); sendWs({ type: 'stop' }); peer = null; show('home'); };
$('voiceAiBtn').onclick = async () => { stopFindTimer(); try { await findStranger('text'); } catch {} };
$('voiceMuteBtn').onclick = () => {
  if (!localStream) return;
  const track = localStream.getAudioTracks()[0]; if (!track) return;
  track.enabled = !track.enabled;
  $('voiceMuteBtn').textContent = track.enabled ? '🎙️' : '🔇';
};
$('voiceEndBtn').onclick = () => { saveChatToHistory(); endCallLocal(false); sendWs({ type: 'voice_end' }); peer = null; showVoiceEnded(); };
$('voiceNextBtn').onclick = async () => {
  saveChatToHistory(); endCallLocal(false); peer = null;
  showVoiceState('finding'); $('voiceAiOffer').hidden = true; startFindTimer();
  sendWs({ type: 'voice_next' });
};
$('voiceKeepBtn').onclick = () => { keepMine = true; $('voiceKeepBtn').classList.add('active'); sendWs({ type: 'keep_in_touch' }); maybeFriend(); };
function voiceReportFlow() {
  if (!peer) return;
  const target = peer;
  showModal(t('reportQ'), [
     [t('report'), () => { addBlock(target); saveChatToHistory(); endCallLocal(false); sendWs({ type: 'report' }); peer = null; }],
     [t('blockOnly'), () => { addBlock(target); saveChatToHistory(); endCallLocal(false); sendWs({ type: 'block' }); peer = null; }],
     [t('cancel'), null]]);
}
$('voiceReportBtn').onclick = voiceReportFlow;
$('voiceTextBtn').onclick = () => { $('voiceTextBox').hidden = !$('voiceTextBox').hidden; if (!$('voiceTextBox').hidden) $('voiceMsgInput').focus(); };
$('voiceComposer').onsubmit = e => {
  e.preventDefault();
  const text = $('voiceMsgInput').value.trim(); if (!text || !peer) return;
  guardedSend(text, true, () => { $('voiceMsgInput').value = ''; });
};
$('findNextBtn').onclick = async () => { if (ratingStars && !ratingSent) await submitReview(); try { await findStranger('voice'); } catch {} };
$('endedHomeBtn').onclick = async () => { if (ratingStars && !ratingSent) await submitReview(); show('home'); loadReviews(); };
$('endedReportBtn').onclick = () => {
  if (lastVoicePeer) addBlock(lastVoicePeer);
  $('endedReportBtn').textContent = '✓ ' + t('reported').split('.')[0];
};
document.querySelectorAll('#stars button').forEach(b => b.onclick = () => {
  ratingStars = +b.dataset.star;
  document.querySelectorAll('#stars button').forEach(x => x.textContent = +x.dataset.star <= ratingStars ? '★' : '☆');
  queueRating();
});
document.querySelectorAll('#ratingTags button').forEach(b => b.onclick = () => {
  const tag = b.dataset.tag;
  ratingTags.has(tag) ? ratingTags.delete(tag) : ratingTags.add(tag);
  b.classList.toggle('active', ratingTags.has(tag));
  queueRating();
});


/* ---------- public reviews (honest real numbers) + private dev message ---------- */
let reviewsData = null;
function starRow(n) { return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)); }
function renderReviews() {
  const box = $('reviewSummary'); if (!box) return;
  if (!reviewsData || !reviewsData.count) {
    box.hidden = true;
    $('reviewsList').innerHTML = '';
    $('reviewsEmpty').hidden = false;
    return;
  }
  box.hidden = false;
  box.textContent = starRow(reviewsData.average) + ' ' + reviewsData.average + ' · ' +
    t('reviewsCount', { avg: reviewsData.average, n: reviewsData.count });
  const comments = reviewsData.comments || [];
  $('reviewsEmpty').hidden = comments.length > 0;
  $('reviewsList').innerHTML = '';
  comments.forEach(c => {
    const d = document.createElement('div'); d.className = 'listitem';
    const head = document.createElement('div');
    const av = document.createElement('span'); av.className = 'reviewAvatar';
    av.textContent = c.avatar || '🙂';
    av.style.background = 'linear-gradient(135deg,hsl(' + (c.hue || 40) + ' 80% 62%),hsl(' + (((c.hue || 40) + 70) % 360) + ' 75% 45%))';
    const name = document.createElement('b'); name.textContent = ' ' + (c.codename || 'Stranger') + ' ';
    const st = document.createElement('span'); st.className = 'reviewStars'; st.textContent = starRow(c.stars);
    head.append(av, name, st);
    const body = document.createElement('div'); body.textContent = c.comment;
    const when = document.createElement('div'); when.className = 'small';
    when.textContent = new Date(c.at).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB');
    d.append(head, body, when);
    $('reviewsList').appendChild(d);
  });
}
async function loadReviews() {
  try { const r = await fetch('/api/reviews'); if (r.ok) { reviewsData = await r.json(); renderReviews(); } } catch {}
}
$('reviewSubmitBtn').onclick = submitReview;
$('devMsgToggle').onclick = () => { $('devMsgForm').hidden = !$('devMsgForm').hidden; };
$('devMsgForm').onsubmit = async e => {
  e.preventDefault();
  const status = $('devMsgStatus'); status.hidden = false;
  const message = $('devMsgText').value.trim();
  if (!message) { status.textContent = t('devMsgEmpty'); return; }
  try {
    const r = await fetch('/api/dev-message', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: $('devMsgName').value.trim(), contact: $('devMsgContact').value.trim(), message }) });
    if (!r.ok) throw new Error('fail');
    status.textContent = t('devMsgSent');
    $('devMsgText').value = '';
  } catch { status.textContent = t('devMsgFail'); }
};
loadReviews();


/* ---------- speed adda: optional 5-minute chat (both sides opted in) ---------- */
const SPEED_MS = 5 * 60 * 1000;
let speedInt = null, speedEndsAt = 0;
function renderSpeedClock() {
  const left = fmtTime(Math.max(0, speedEndsAt - Date.now()));
  const a = $('speedClock'), b = $('voiceSpeedClock');
  if (a) a.textContent = left;
  if (b) b.textContent = left;
}
function startSpeedTimer() {
  stopSpeedTimer();
  speedEndsAt = Date.now() + SPEED_MS;
  $('speedBanner').hidden = false;
  $('voiceSpeedBanner').hidden = false;
  renderSpeedClock();
  speedInt = setInterval(() => {
    renderSpeedClock();
    if (Date.now() >= speedEndsAt) {
      stopSpeedTimer();
      if (!peer) return;
      beep();
      showModal(t('speedEndQ'), [
        [t('speedExtend'), () => { sendWs({ type: 'speed_extend' }); }],
        [t('speedNext'), async () => {
          saveChatToHistory(); endCallLocal(false);
          if (currentMode === 'voice') { peer = null; showVoiceState('finding'); $('voiceAiOffer').hidden = true; startFindTimer(); sendWs({ type: 'voice_next' }); }
          else { try { await findStranger('text'); } catch {} }
        }]]);
    }
  }, 500);
}
function stopSpeedTimer() {
  clearInterval(speedInt); speedInt = null;
  const a = $('speedBanner'), b = $('voiceSpeedBanner');
  if (a) a.hidden = true;
  if (b) b.hidden = true;
}

/* ---------- saved chats: local only, auto-delete after 24h ---------- */
const SAVED_TTL_MS = 24 * 3600 * 1000;
function loadSaved() {
  const list = store.get('savedChats', []).filter(x => x && Date.now() - x.at < SAVED_TTL_MS);
  store.set('savedChats', list);
  return list;
}
function saveCurrentChat() {
  if (!peer || chatLog.length === 0) { sysMsg(t('saveEmpty')); return; }
  const list = loadSaved();
  const label = peer.isAI ? t('aiTitle')
    : peer.campus ? t('campusPeer')
    : (peer.codename || peer.nickname || 'Stranger');
  list.unshift({ id: 's' + Date.now().toString(36), at: Date.now(), label,
    messages: chatLog.slice(-100) });
  store.set('savedChats', list.slice(0, 30));
  sysMsg(t('chatSaved'));
}
function renderSaved() {
  const list = loadSaved();
  const box = $('savedList'); if (!box) return;
  box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<p class="small">' + t('noSaved') + '</p>'; return; }
  list.forEach(item => {
    const d = document.createElement('div'); d.className = 'listitem';
    const head = document.createElement('div');
    const b = document.createElement('b'); b.textContent = item.label;
    const when = document.createElement('div'); when.className = 'small';
    when.textContent = new Date(item.at).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB') +
      ' · ' + t('savedExpires', { when: new Date(item.at + SAVED_TTL_MS).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB') });
    head.append(b, when);
    const msgs = document.createElement('div'); msgs.className = 'small savedMsgs';
    msgs.textContent = item.messages.map(m => (m.from === 'me' ? 'You: ' : 'Them: ') + m.text).join('\n');
    const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost';
    del.textContent = '🗑️ ' + t('deleteSaved');
    del.onclick = () => {
      store.set('savedChats', loadSaved().filter(x => x.id !== item.id));
      renderSaved();
    };
    d.append(head, msgs, del);
    box.appendChild(d);
  });
}

/* ---------- stickers + icebreakers ---------- */
const STICKERS = ['😊','😂','🥰','😍','🤔','😴','🥳','👍','👏','🙏','❤️','🔥','🎉','☕','🍵','🌧️','⚽','🎵','📚','🌙'];
function stickerBubble(emoji, mine) {
  const d = document.createElement('div');
  d.className = 'bubble sticker ' + (mine ? 'me' : 'them');
  d.textContent = emoji;
  $('messages').appendChild(d); scrollDown();
  chatLog.push({ from: mine ? 'me' : 'them', text: emoji, at: Date.now() });
}
const ICEBREAKERS = {
  bn: ['আজকের দিনের সবচেয়ে ভালো মুহূর্ত কোনটা?', 'চা নাকি কফি — কোনটা ছাড়া চলবে না?',
    'সুযোগ পেলে কোথায় ঘুরতে যেতে চান?', 'শেষ কোন গানটা বারবার শুনছেন?',
    'ছোটবেলার প্রিয় খেলা কী ছিল?', 'একটা সুপারপাওয়ার পেলে কোনটা নেবেন?',
    'বৃষ্টির দিনে আপনার প্রিয় কাজ কী?', 'কোন বই বা সিনেমা সবাইকে দেখতে বলবেন?'],
  en: ['What was the best moment of your day?', 'Tea or coffee — which could you never give up?',
    'If you could travel anywhere, where would you go?', 'Which song is on repeat for you lately?',
    'What was your favourite childhood game?', 'If you had one superpower, what would it be?',
    'What do you love doing on a rainy day?', 'Which book or film should everyone experience?']
};
function sendIcebreaker() {
  if (!peer) { sysMsg(t('waitMatch')); return; }
  const list = ICEBREAKERS[lang === 'bn' ? 'bn' : 'en'];
  const q = list[Math.floor(Math.random() * list.length)];
  sysMsg(t('icebreakerLabel'));
  bubble(q, true);
  sendWs({ type: 'icebreaker', text: q });
}

/* ---------- share / QR / install (PWA) ---------- */
const SITE_URL = 'https://hellostrangerchat.onrender.com';
const CAMPUS_URL = SITE_URL + '/?campus=sreepur';
function drawShareQRs() {
  if (typeof drawQR !== 'function') return;
  drawQR($('qrMain'), SITE_URL, 220);
  drawQR($('qrCampus'), CAMPUS_URL, 220);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); alert(t('linkCopied')); }
  catch { prompt(t('copyLink'), text); }
}
function downloadCanvas(canvas, name) {
  if (!canvas) return;
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = name;
  a.click();
}
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstall = e;
  const b = $('installBtn'); if (b) b.hidden = false;
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  const b = $('installBtn'); if (b) b.hidden = true;
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

/* ---------- campus / share / nav wiring ---------- */
$('campusToggleBtn').onclick = () => {
  settings.campus = !settings.campus;
  if (settings.campus) settings.mode = 'text'; /* campus starts with text chat */
  saveSettings(); renderCampus(); renderMode();
  if (settings.campus) $('campusCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
};
$('departmentInput').addEventListener('input', e => {
  settings.department = e.target.value.trim().slice(0, 40);
  saveSettings();
});
$('speedToggle').onchange = e => { settings.speed = e.target.checked; saveSettings(); };
$('saveChatBtn').onclick = saveCurrentChat;
$('stickerBtn').onclick = () => {
  const picker = $('stickerPicker');
  if (!picker.children.length) {
    STICKERS.forEach(emoji => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = emoji;
      b.onclick = () => {
        picker.hidden = true;
        if (!peer) { sysMsg(t('waitMatch')); return; }
        stickerBubble(emoji, true);
        sendWs({ type: 'sticker', emoji });
      };
      picker.appendChild(b);
    });
  }
  picker.hidden = !picker.hidden;
};
/* tap outside the sticker panel (or press Escape) to close it */
document.addEventListener('click', e => {
  const picker = $('stickerPicker');
  if (picker.hidden) return;
  if (!picker.contains(e.target) && !$('stickerBtn').contains(e.target)) picker.hidden = true;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') $('stickerPicker').hidden = true;
});
$('iceBtn').onclick = sendIcebreaker;
$('copyLinkBtn').onclick = () => copyText(SITE_URL);
$('copyCampusBtn').onclick = () => copyText(CAMPUS_URL);
$('shareSiteBtn').onclick = async () => {
  const data = { title: 'HelloStranger', text: 'Chat with a random stranger. No sign-up!', url: SITE_URL };
  try { if (navigator.share) await navigator.share(data); else await copyText(SITE_URL); } catch {}
};
$('qrMainDl').onclick = () => downloadCanvas($('qrMain'), 'hellostranger-qr.png');
$('qrCampusDl').onclick = () => downloadCanvas($('qrCampus'), 'hellostranger-campus-qr.png');
$('installBtn').onclick = async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  try { await deferredInstall.userChoice; } catch {}
  deferredInstall = null;
  $('installBtn').hidden = true;
};
document.querySelectorAll('#bottomNav button').forEach(b => b.onclick = () => {
  const nav = b.dataset.nav;
  if (nav === 'home') show('home');
  else if (nav === 'saved') show('saved');
  else if (nav === 'campus') {
    show('home');
    if (!settings.campus) { settings.campus = true; settings.mode = 'text'; saveSettings(); renderCampus(); renderMode(); }
    setTimeout(() => $('campusCard').scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  } else if (nav === 'group') { $('groupEnterBtn').click(); }
  else if (nav === 'join') {
    show('home');
    setTimeout(() => $('codeBox').scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  } else if (nav === 'start') {
    show('home');
    setTimeout(() => $('startBtn').scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }
});

/* ---------- campus landing: overview / code join / group ---------- */
let myCode = '', groupSelf = null, lastStats = null;
function renderOverview(stats) {
  lastStats = stats;
  if ($('ovOnline')) $('ovOnline').textContent = stats.online;
  if ($('ovChatting')) $('ovChatting').textContent = stats.chatting;
  if ($('ovRooms')) $('ovRooms').textContent = stats.activeRooms;
  renderOverviewSaved();
}
function renderOverviewSaved() {
  const el = $('ovSaved'); if (!el) return;
  try { el.textContent = loadSaved().length; } catch { el.textContent = '0'; }
}
function requestStats() { if (ws && ws.readyState === 1) sendWs({ type: 'stats' }); }
setInterval(requestStats, 15000);
function codeStatus(text) { const el = $('codeStatus'); if (el) { el.hidden = false; el.textContent = text; } }
function campusPayload() {
  return { nickname: settings.nickname || '', program: settings.program || '',
    department: settings.department || '', mood: settings.mood || '', lang };
}
function ageOk() {
  if (!$('ageCheck').checked) {
    const row = $('ageCheckRow');
    if (row) { row.classList.remove('shake'); void row.offsetWidth;
      row.classList.add('shake', 'flash');
      setTimeout(() => row.classList.remove('shake', 'flash'), 1600);
      row.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return false;
  }
  return true;
}
function renderAgeState() {
  const on = $('ageCheck') && $('ageCheck').checked;
  const btn = $('startBtn'); if (btn) btn.classList.toggle('needsAge', !on);
  const hint = $('ageHint'); if (hint) hint.hidden = !!on;
}
function groupSys(text) {
  const box = $('groupMessages'); if (!box) return;
  const d = document.createElement('div'); d.className = 'sys'; d.textContent = text;
  box.appendChild(d); box.scrollTop = box.scrollHeight;
}
function groupBubble(msg) {
  const box = $('groupMessages'); if (!box) return;
  const mine = groupSelf && msg.peerId === groupSelf.peerId;
  const wrap = document.createElement('div'); wrap.className = 'groupMsg ' + (mine ? 'me' : 'them');
  const head = document.createElement('button'); head.type = 'button'; head.className = 'groupName';
  head.textContent = (msg.avatar || '🙂') + ' ' + (msg.codename || 'Stranger') +
    (msg.program ? ' · ' + programLabel(msg.program) : '');
  if (!mine) head.onclick = () => showModal(t('groupBlockQ', { name: msg.codename || 'Stranger' }), [
    [t('blockOnly'), () => { addBlock({ peerId: msg.peerId, codename: msg.codename, avatar: msg.avatar }); sendWs({ type: 'group_block', peerId: msg.peerId }); }],
    [t('report'), () => { addBlock({ peerId: msg.peerId, codename: msg.codename, avatar: msg.avatar }); sendWs({ type: 'group_report', peerId: msg.peerId }); }],
    [t('cancel'), null]]);
  const body = document.createElement('div'); body.className = 'bubble ' + (mine ? 'me' : 'them');
  body.textContent = msg.text; body.dataset.text = msg.text;
  if (!mine) maybeTranslate(body, msg.text);
  wrap.append(head, body); box.appendChild(wrap);
  box.scrollTop = box.scrollHeight;
  if (!mine && asksPersonal(msg.text)) groupSys(t('safetyAsk'));
}
function renderGroupMembers(msg) {
  const sub = $('groupSub'), box = $('groupMembers');
  if (sub && groupSelf) sub.textContent = t('groupYouAre', { name: (groupSelf.avatar || '') + ' ' + groupSelf.codename }) +
    ' · ' + t('groupMembersN', { n: msg.count });
  if (!box) return;
  box.innerHTML = '';
  (msg.members || []).forEach(m => {
    const chip = document.createElement('span'); chip.className = 'chip';
    chip.textContent = (m.avatar || '🙂') + ' ' + m.codename + (m.program ? ' · ' + programLabel(m.program) : '');
    box.appendChild(chip);
  });
  if (lastStats) { /* overview refreshes on next stats tick */ }
  requestStats();
}
$('shieldBtn').onclick = () => {
  show('home');
  const d = $('rulesDetails'); d.hidden = false;
  $('rulesToggle').setAttribute('aria-expanded', 'true');
  setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
};
$('campusStartBtn').onclick = () => { settings.mode = 'text'; saveSettings(); renderMode(); $('startBtn').click(); };
$('campusCodeBtn').onclick = () => $('codeBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
$('campusRulesBtn').onclick = () => $('shieldBtn').click();
$('campusInstallBtn').onclick = async () => {
  if (deferredInstall) { $('installBtn').click(); }
  else alert(t('installHint'));
};
$('codeCreateBtn').onclick = async () => {
  if (!ageOk()) return;
  try { await connect(); sendWs({ type: 'code_create', ...campusPayload() }); }
  catch { codeStatus(t('couldNot')); }
};
$('codeCopyBtn').onclick = async () => { if (myCode) { await copyText(myCode); codeStatus(t('codeCopied')); } };
$('codeCancelBtn').onclick = () => sendWs({ type: 'code_cancel' });
$('codeJoinGoBtn').onclick = async () => {
  if (!ageOk()) return;
  const code = $('codeInput').value.trim().toUpperCase();
  if (!code) { codeStatus(t('codeNotFound')); return; }
  currentMode = 'text';
  try { await connect(); sendWs({ type: 'code_join', code, ...campusPayload() }); }
  catch { codeStatus(t('couldNot')); }
};
$('groupEnterBtn').onclick = async () => {
  if (!ageOk()) return;
  try { await connect(); sendWs({ type: 'group_join', ...campusPayload() }); }
  catch { alert(t('couldNot')); }
};
$('groupLeaveBtn').onclick = () => sendWs({ type: 'group_leave' });
$('groupBackBtn').onclick = () => sendWs({ type: 'group_leave' });
$('groupComposer').onsubmit = e => {
  e.preventDefault();
  const text = $('groupInput').value.trim(); if (!text) return;
  const sendIt = () => { sendWs({ type: 'group_chat', text, id: nextMsgId() }); $('groupInput').value = ''; };
  if (linkRestrictedNow()) { groupSys(t('linkRestricted', { n: Math.max(1, Math.ceil((linkRestrictUntilClient - Date.now()) / 60000)) })); return; }
  if (containsLink(text)) { groupSys(t('linkBlocked')); sendWs({ type: 'group_chat', text, id: nextMsgId() }); return; }
  if (looksLikePhone(text)) {
    showModal(t('safetyShare'), [[t('sendAnyway'), sendIt], [t('editMsg'), null]]);
  } else sendIt();
};

/* deep link: ?campus=sreepur opens campus mode directly */
try {
  if (new URLSearchParams(location.search).get('campus') === 'sreepur' && !settings.campus) {
    settings.campus = true; settings.mode = 'text'; saveSettings();
  }
} catch {}
initCampusBanner();
drawShareQRs();
loadSaved(); /* prune saved chats older than 24h on every load */

/* first visit: full-screen language choice; remembered afterwards */
if (settings.lang) document.documentElement.classList.add('lang-chosen');
document.querySelectorAll('.splash-btn').forEach(b => b.onclick = () => {
  lang = b.dataset.lang; settings.lang = lang; saveSettings(); applyLang();
  document.documentElement.classList.add('lang-chosen');
  sendWs({ type: 'lang', lang });
});
applyLang(); applyTheme(); show('home');
fetch('/api/site-state').then(r => r.json()).then(renderSiteState).catch(() => {});
$('aiStayBtn').onclick = () => { hideAiBanner(); sendWs({ type: 'ai_stay' }); };
$('translateBtn').onclick = () => {
  settings.translate = settings.translate === false ? true : false;
  saveSettings(); renderTranslateBtn();
$('ageCheck').addEventListener('change', renderAgeState); renderAgeState();
  if (settings.translate !== false) {
    document.querySelectorAll('.bubble.them').forEach(el => { if (el.dataset.text) maybeTranslate(el, el.dataset.text); });
  } else {
    document.querySelectorAll('.translation').forEach(el => el.remove());
  }
};
renderTranslateBtn();
$('campusStayBtn').onclick = () => { hideTransferBanner(); sendWs({ type: 'campus_stay' }); };
$('langSelect').onchange = e => { lang = e.target.value; settings.lang = lang; saveSettings(); applyLang(); sendWs({ type: 'lang', lang }); };
/* anonymous visit count for the developer's private admin page:
   random browser id only (server keeps just its hash), once per tab session */
try {
  if (!sessionStorage.getItem('hs_visit_sent')) {
    sessionStorage.setItem('hs_visit_sent', '1');
    let visitorId = store.get('visitor', '');
    if (!visitorId) {
      visitorId = (crypto.randomUUID ? crypto.randomUUID() : 'v' + Date.now() + Math.random().toString(36).slice(2));
      store.set('visitor', visitorId);
    }
    fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId, referrer: document.referrer || '', country: settings.country || '' }) }).catch(() => {});
  }
} catch {}
connect().catch(() => {});
