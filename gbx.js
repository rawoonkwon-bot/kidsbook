// v389: 글방쪽지 · 고전 빙고 빙고 — 아이마다 코스(초저 · 초고 · 중등)별 3×3 판, 책장 완독과 도장이 이어져요, 같이 하기(친구 판 · 새 소식 · ♡)
import { sbClient, myId } from "./sync.js";
const COURSES = {"low":{"name":"초저 코스","sub":"초 2~4학년 · 아이세움","free":false,"legs":[["고대","#C49A12",[{"t":"쿠오 바디스","a":"헨릭 시엔키에비츠","p":"아이세움","i":"9788937849046","c":"546797:20230906180621"},{"t":"일리아드 오디세이","a":"호메로스","p":"아이세움","i":"9788937849114","c":"546517:20221025150451"},{"t":"플루타르크 영웅전","a":"플루타르코스","p":"아이세움","i":"9788937849848","c":"546876:20211228200856"},{"t":"그리스 로마 신화","a":"토머스 불핀치 외","p":"아이세움","i":"9788937849855","c":"546573:20221025150706"}]],["중세","#8A6A2F",[{"t":"파리의 노트르담","a":"빅토르 위고","p":"아이세움","i":"9788937848926","c":"547158:20221025150439"},{"t":"구운몽","a":"김만중","p":"아이세움","i":"9788937849084","c":"546799:20230906162951"},{"t":"아라비안나이트","a":"작자 미상","p":"아이세움","i":"9788937849718","c":"546863:20221025150658"},{"t":"로미오와 줄리엣","a":"셰익스피어","p":"아이세움","i":"9788937849763","c":"547121:20221025150711"}]],["대항해·혁명","#D8711F",[{"t":"걸리버 여행기","a":"조너선 스위프트","p":"아이세움","i":"9788937840852","c":"546037:20220120155350"},{"t":"돈키호테","a":"미겔 데 세르반테스 (에두아르도 알론소 엮음)","p":"아이세움","i":"9788937840876","c":"546345:20221025150555"},{"t":"전쟁과 평화","a":"톨스토이","p":"아이세움","i":"9788937840913","c":"546349:20221025150525"},{"t":"허풍선이 남작의 모험","a":"고트프리트 뷔르거","p":"아이세움","i":"9788937841019","c":"546356:20261201111416"},{"t":"오만과 편견","a":"제인 오스틴","p":"아이세움","i":"9788937841088","c":"546032:20261201111416"},{"t":"로빈슨 크루소","a":"대니얼 디포","p":"아이세움","i":"9788937841095","c":"546362:20261201111416"},{"t":"파우스트 1","a":"괴테","p":"아이세움","i":"9788937841125","c":"546034:20261201111400"},{"t":"폭풍의 언덕","a":"에밀리 브론테","p":"아이세움","i":"9788937841156","c":"546036:20261201111401"},{"t":"보물섬","a":"로버트 루이스 스티븐슨","p":"아이세움","i":"9788937848537","c":"547000:20220118154731"},{"t":"삼총사","a":"알렉상드르 뒤마","p":"아이세움","i":"9788937848629","c":"546470:20221025150457"},{"t":"베니스의 상인","a":"셰익스피어","p":"아이세움","i":"9788937848674","c":"546758:20221025150522"},{"t":"왕자와 거지","a":"마크 트웨인","p":"아이세움","i":"9788937849602","c":"547105:20221025150652"},{"t":"젊은 베르테르의 슬픔","a":"괴테","p":"아이세움","i":"9788937849657","c":"546857:20220113155320"},{"t":"주홍 글자","a":"너새니얼 호손","p":"아이세움","i":"9788937849671","c":"547241:20220120152949"},{"t":"말괄량이 길들이기","a":"윌리엄 셰익스피어","p":"아이세움","i":"9788937849800","c":"546874:20220113163316"}]],["19세기 전반","#2A7F86",[{"t":"죄와 벌","a":"도스토옙스키","p":"아이세움","i":"9788937840883","c":"546023:20221025150426"},{"t":"지구에서 달까지","a":"쥘 베른","p":"아이세움","i":"9788937840920","c":"546024:20221025150602"},{"t":"허클베리 핀의 모험","a":"마크 트웨인","p":"아이세움","i":"9788937840937","c":"546041:20221025150535"},{"t":"이상한 나라의 앨리스","a":"루이스 캐럴","p":"아이세움","i":"9788937840951","c":"546026:20251204110719"},{"t":"레미제라블","a":"빅토르 위고","p":"아이세움","i":"9788937840982","c":"546028:20220118163214"},{"t":"제인 에어","a":"샬럿 브론테","p":"아이세움","i":"9788937841033","c":"546047:20261201111416"},{"t":"올리버 트위스트","a":"찰스 디킨스","p":"아이세움","i":"9788937841040","c":"546030:20261201111416"},{"t":"톰 아저씨의 오두막","a":"해리엇 비처 스토","p":"아이세움","i":"9788937841149","c":"546350:20261201111400"},{"t":"작은 아씨들","a":"루이자 메이 올컷","p":"아이세움","i":"9788937848506","c":"546460:20221025150448"},{"t":"크리스마스 캐럴","a":"찰스 디킨스","p":"아이세움","i":"9788937848520","c":"547115:20221025150427"},{"t":"톰 소여의 모험","a":"마크 트웨인","p":"아이세움","i":"9788937848544","c":"546463:20221025150402"},{"t":"꼬마 철학자","a":"알퐁스 도데","p":"아이세움","i":"9788937848599","c":"546750:20221025150451"},{"t":"검은 고양이","a":"에드거 앨런 포","p":"아이세움","i":"9788937848667","c":"546474:20220405171857"},{"t":"바람과 함께 사라지다","a":"마거릿 미첼","p":"아이세움","i":"9788937848940","c":"546503:20221025150555"},{"t":"해저 2만 리","a":"쥘 베른","p":"아이세움","i":"9788937848971","c":"546789:20221025150556"},{"t":"적과 흑","a":"스탕달","p":"아이세움","i":"9788937848995","c":"547043:20221025150449"},{"t":"몬테크리스토 백작","a":"알렉상드르 뒤마","p":"아이세움","i":"9788937849053","c":"547171:20221025150522"},{"t":"2년간의 휴가","a":"쥘 베른","p":"아이세움","i":"9788937849077","c":"546513:20230906155312"},{"t":"목로주점","a":"에밀 졸라","p":"아이세움","i":"9788937849091","c":"547174:20230906190704"},{"t":"모비 딕","a":"허먼 멜빌","p":"아이세움","i":"9788937849589","c":"547227:20211228200846"},{"t":"카라마조프가의 형제들","a":"도스토옙스키","p":"아이세움","i":"9788937849664","c":"547110:20221025150659"},{"t":"여자의 일생","a":"모파상","p":"아이세움","i":"9788937849756","c":"547248:20220808174052"},{"t":"사랑의 요정","a":"조르주 상드","p":"아이세움","i":"9788937849787","c":"546566:20221025150734"},{"t":"눈의 여왕","a":"한스 크리스티안 안데르센","p":"아이세움","i":"9788937849794","c":"547252:20251204110727"},{"t":"위대한 유산","a":"찰스 디킨스","p":"아이세움","i":"9788937849893","c":"547133:20221025150707"}]],["19세기 후반","#3F8F4E",[{"t":"좁은 문","a":"앙드레 지드","p":"아이세움","i":"9788937840869","c":"546323:20221025150558"},{"t":"정글북","a":"러디어드 키플링","p":"아이세움","i":"9788937840890","c":"546039:20221025150421"},{"t":"지킬 박사와 하이드 씨의 기이한 사건","a":"스티븐슨","p":"아이세움","i":"9788937840906","c":"546327:20221025150538"},{"t":"비밀의 화원","a":"프랜시스 호지슨 버넷","p":"아이세움","i":"9788937840944","c":"546330:20221025150513"},{"t":"아큐정전","a":"루쉰","p":"아이세움","i":"9788937840968","c":"546043:20221025150531"},{"t":"변신·시골의사","a":"카프카","p":"아이세움","i":"9788937840975","c":"546352:20221025150418"},{"t":"어머니","a":"막심 고리키","p":"아이세움","i":"9788937840999","c":"546335:20221025150537"},{"t":"오즈의 마법사","a":"L. 프랭크 바움","p":"아이세움","i":"9788937841002","c":"546045:20261201111416"},{"t":"도련님","a":"나쓰메 소세키","p":"아이세움","i":"9788937841026","c":"546339:20261201111416"},{"t":"피터 팬","a":"제임스 매튜 배리","p":"아이세움","i":"9788937841057","c":"546360:20261201111416"},{"t":"닐스의 이상한 모험","a":"셀마 라겔뢰프","p":"아이세움","i":"9788937841071","c":"546049:20251204110726"},{"t":"홍당무","a":"쥘 르나르","p":"아이세움","i":"9788937841101","c":"546346:20261201111416"},{"t":"파랑새","a":"모리스 마테를링크","p":"아이세움","i":"9788937841132","c":"546366:20261201111400"},{"t":"하이디","a":"요한나 슈피리","p":"아이세움","i":"9788937848513","c":"546744:20221025150536"},{"t":"80일간의 세계 일주","a":"쥘 베른","p":"아이세움","i":"9788937848551","c":"546746:20221025150517"},{"t":"사람은 무엇으로 사는가","a":"톨스토이","p":"아이세움","i":"9788937848568","c":"547002:20220118162717"},{"t":"장 크리스토프","a":"로맹 롤랑","p":"아이세움","i":"9788937848605","c":"547006:20211231155941"},{"t":"오페라의 유령","a":"가스통 르루","p":"아이세움","i":"9788937848612","c":"547123:20220630125053"},{"t":"테스","a":"토머스 하디","p":"아이세움","i":"9788937848636","c":"546754:20221025150457"},{"t":"파브르 곤충기","a":"장 앙리 파브르","p":"아이세움","i":"9788937848650","c":"547127:20221025150534"},{"t":"키다리 아저씨","a":"진 웹스터","p":"아이세움","i":"9788937848964","c":"547162:20221025150418"},{"t":"별","a":"알퐁스 도데","p":"아이세움","i":"9788937848988","c":"546507:20220630125054"},{"t":"시턴 동물기","a":"어니스트 톰슨 시턴","p":"아이세움","i":"9788937849015","c":"546791:20221025150458"},{"t":"도리언 그레이의 초상","a":"오스카 와일드","p":"아이세움","i":"9788937849022","c":"547047:20251204110719"},{"t":"빨간 머리 앤","a":"루시 모드 몽고메리","p":"아이세움","i":"9788937849060","c":"547051:20221025150533"},{"t":"부활","a":"톨스토이","p":"아이세움","i":"9788937849107","c":"547054:20230906182510"},{"t":"셜록 홈스의 모험","a":"아서 코넌 도일","p":"아이세움","i":"9788937849619","c":"546852:20251204110726"},{"t":"오 헨리 단편선","a":"오 헨리","p":"아이세움","i":"9788937849688","c":"546861:20221025150653"},{"t":"사랑의 가족","a":"아그네스 자퍼","p":"아이세움","i":"9788937849695","c":"547113:20221025150711"},{"t":"엄마 찾아 삼만리","a":"에드몬도 데 아미치스","p":"아이세움","i":"9788937849732","c":"547117:20221025150653"},{"t":"괴도 신사 아르센 뤼팽","a":"모리스 르블랑","p":"아이세움","i":"9788937849749","c":"546867:20211228200846"},{"t":"안나 카레니나","a":"톨스토이","p":"아이세움","i":"9788937849770","c":"546870:20221025150706"},{"t":"악동 일기","a":"빅토리아 빅터","p":"아이세움","i":"9788937849817","c":"546570:20221025150722"},{"t":"사랑의 학교","a":"에드몬도 데 아미치스","p":"아이세움","i":"9788937849824","c":"547125:20221025150720"},{"t":"플랜더스의 개","a":"위다","p":"아이세움","i":"9788937849831","c":"547256:20221025150714"},{"t":"인형의 집","a":"입센","p":"아이세움","i":"9788937849862","c":"547129:20221025150706"},{"t":"수레바퀴 아래서","a":"헤르만 헤세","p":"아이세움","i":"9788937849886","c":"547260:20221025150707"}]],["세계대전","#7B4BB0",[{"t":"동물농장","a":"조지 오웰","p":"아이세움","i":"9788937840845","c":"546022:20211029184756"},{"t":"위대한 개츠비","a":"피츠제럴드","p":"아이세움","i":"9788937841064","c":"546342:20261201111416"},{"t":"안네의 일기","a":"안네 프랑크","p":"아이세움","i":"9788937848575","c":"547119:20221025150547"},{"t":"어린 왕자","a":"앙투안 드 생텍쥐페리","p":"아이세움","i":"9788937848582","c":"546467:20221025150536"},{"t":"대지","a":"펄 벅","p":"아이세움","i":"9788937849626","c":"547234:20221025150658"},{"t":"데미안","a":"헤르만 헤세","p":"아이세움","i":"9788937849725","c":"547245:20221025150645"}]],["냉전","#2B6CB0",[{"t":"노인과 바다","a":"헤밍웨이","p":"아이세움","i":"9788937849596","c":"546554:20221025150658"}]],["현대와 미래","#1F4F7A",[{"t":"타임머신","a":"허버트 조지 웰스","p":"아이세움","i":"9788937841118","c":"546052:20261201111416"},{"t":"1984","a":"조지 오웰","p":"아이세움","i":"9788937848643","c":"547011:20221025150610"}]],["우리 역사 · 고대·삼국","#B83F7A",[{"t":"삼국유사","a":"일연","p":"아이세움","i":"9788937848933","c":"546785:20221025150434"}]],["우리 역사 · 고려·조선","#B83F7A",[{"t":"열하일기","a":"박지원","p":"아이세움","i":"9788937848957","c":"547040:20221025150513"},{"t":"난중일기","a":"이순신","p":"아이세움","i":"9788937849039","c":"546510:20230906163140"}]],["우리 역사 · 일제강점기","#B83F7A",[{"t":"압록강은 흐른다","a":"이미륵","p":"아이세움","i":"9788937849008","c":"547166:20221025150426"}]],["그 밖의 고전","#7E8780",[{"t":"탈무드","p":"아이세움"}]]]},"high":{"name":"초고 코스","sub":"초 4~6학년 · 비룡소·네버랜드","free":true,"legs":[["고대 신화와 영웅","#C49A12",[{"t":"트로이 전쟁","a":"패드라익 콜럼","p":"비룡소","i":"9788949140803","c":"615396:20240727112918"},{"t":"이솝 우화","a":"이솝","p":"비룡소","i":"9788949141091","c":"614701:20261024111022"},{"t":"라마야나","a":"발미키 (김재민 엮음)","p":"비룡소","i":"9788949140858","c":"615985:20250610112814"}]],["중세 기사와 길","#8A6A2F",[{"t":"아서 왕과 원탁의 기사들","a":"제임스 놀스","p":"비룡소","i":"9788949140810","c":"615984:20251106110940"},{"t":"로빈 후드의 모험","a":"하워드 파일","p":"비룡소","i":"9788949140964","c":"615988:20250401113708"},{"t":"동방견문록","a":"마르코 폴로, 루스티켈로","p":"비룡소","i":"9788949141640","c":"6552449:20240214154943"}]],["왕과 기사의 시대","#D8711F",[{"t":"왕자와 거지","a":"마크 트웨인","p":"비룡소","i":"9788949141855","c":"7247624:20260915122609"},{"t":"돈키호테","a":"미겔 데 세르반테스 (에두아르도 알론소 엮음)","p":"비룡소","i":"9788949140971","c":"614683:20250108114051"},{"t":"셰익스피어 이야기","a":"찰스 램, 메리 램","p":"비룡소","i":"9788949141039","c":"615990:20250312114152"}]],["바다와 섬","#2A7F86",[{"t":"로빈슨 크루소","a":"대니얼 디포","p":"비룡소","i":"9788949141312","c":"5124215:20241207133430"},{"t":"걸리버 여행기","a":"조너선 스위프트","p":"비룡소","i":"9788949141206","c":"615993:20251227110830"},{"t":"보물섬","a":"로버트 루이스 스티븐슨","p":"비룡소","i":"9788949140735","c":"615982:20260501111020"}]],["프랑스의 칼과 혁명","#C0392B",[{"t":"삼총사","a":"알렉상드르 뒤마","p":"비룡소","i":"9788949141602","c":"6356257:20240416170301"},{"t":"레 미제라블","a":"빅토르 위고","p":"비룡소","i":"9788949141121","c":"614968:20261016110856"},{"t":"몬테크리스토 백작","a":"알렉상드르 뒤마","p":"비룡소","i":"9788949141336","c":"5397788:20250409144037"}]],["19세기 아이들","#3F8F4E",[{"t":"크리스마스 캐럴","a":"찰스 디킨스","p":"비룡소","i":"9788949140780","c":"614923:20250919110306"},{"t":"톰 소여의 모험","a":"마크 트웨인","p":"비룡소","i":"9788949141343","c":"5462289:20250528141034"},{"t":"작은 아씨들","a":"루이자 메이 올컷","p":"비룡소","i":"9788949141282","c":"4831898:20241207125844"}]],["상상과 과학","#7B4BB0",[{"t":"이상한 나라의 앨리스","a":"루이스 캐럴","p":"비룡소","i":"9788949140889","c":"615404:20240117183350"},{"t":"해저 2만 리","a":"쥘 베른","p":"비룡소","i":"9788949140988","c":"615417:20240215175154"},{"t":"2년간의 휴가","a":"쥘 베른","p":"비룡소","i":"9788949140872","c":"614670:20261127111014"},{"t":"프랑켄슈타인","a":"메리 셸리","p":"비룡소","i":"9788949141114","c":"615434:20250724110328"}]],["세계 일주와 제국","#2B6CB0",[{"t":"80일간의 세계 일주","a":"쥘 베른","p":"비룡소","i":"9788949141046","c":"614955:20260607111114"},{"t":"정글북","a":"러디어드 키플링","p":"비룡소","i":"9788949141190","c":"614708:20260206110613"},{"t":"지킬 박사와 하이드 씨","a":"스티븐슨","p":"비룡소","i":"9788949141060","c":"615991:20260205110832"}]],["자라는 아이들","#B83F7A",[{"t":"소공녀","a":"프랜시스 호지슨 버넷","p":"비룡소","i":"9788949140919","c":"614677:20250621113351"},{"t":"비밀의 화원","a":"프랜시스 호지슨 버넷","p":"비룡소","i":"9788949141008","c":"614947:20230707160120"},{"t":"빨간 머리 앤","a":"루시 모드 몽고메리","p":"비룡소","i":"9788949141237","c":"614976:20250627113443"}]],["전쟁의 시대와 그 너머","#1F4F7A",[{"t":"어린 왕자","a":"앙투안 드 생텍쥐페리","p":"비룡소","i":"9788949140865","c":"614933:20261127111015"},{"t":"은하 철도의 밤","a":"미야자와 겐지","p":"비룡소","i":"9788949141015","c":"614689:20260807121245"},{"t":"마치우시 왕 1세","a":"야누시 코르착","p":"시공주니어","i":"9788952785961","c":"646409:20260305110904"}]],["보물섬","#D8A23A",[{"t":"마법사의 조카","p":"시공주니어","a":"C. S. 루이스"},{"t":"사자와 마녀와 옷장","a":"C. S. 루이스","p":"시공주니어","i":"9788952787736","c":"4886701:20260515113443"},{"t":"말과 소년","p":"시공주니어","a":"C. S. 루이스"},{"t":"캐스피언 왕자","p":"시공주니어","a":"C. S. 루이스"},{"t":"새벽 출정호의 항해","p":"시공주니어","a":"C. S. 루이스"},{"t":"은의자","p":"시공주니어","a":"C. S. 루이스"},{"t":"마지막 전투","p":"시공주니어","a":"C. S. 루이스"},{"t":"동물 농장","a":"조지 오웰","p":"비룡소","i":"9788949141350","c":"5504036:20250528141530"}]]]},"mid":{"name":"중등 코스","sub":"중학생 추천 · 초등 고학년 도전","free":true,"legs":[["셰익스피어와 근대","#8A6A2F",[{"t":"햄릿","a":"셰익스피어","p":"민음사","i":"9788937460036","c":"540769:20241220113513"},{"t":"로미오와 줄리엣","a":"셰익스피어","p":"민음사","i":"9788937461736","c":"540939:20251214110643"},{"t":"베니스의 상인","a":"셰익스피어","p":"민음사","i":"9788937462627","c":"541082:20251125110915"}]],["18세기 · 마음의 발견","#D8711F",[{"t":"젊은 베르테르의 슬픔","a":"괴테","p":"민음사","i":"9788937460258","c":"540791:20251206110932"},{"t":"오만과 편견","a":"제인 오스틴","p":"민음사","i":"9788937460883","c":"540854:20261015110726"}]],["19세기 전반","#2A7F86",[{"t":"적과 흑","a":"스탕달","p":"민음사","i":"9788937460951","c":"540861:20260917111018"},{"t":"제인 에어","a":"샬럿 브론테","p":"민음사","i":"9788937461095","c":"540875:20260226110859"},{"t":"폭풍의 언덕","a":"에밀리 브론테","p":"민음사","i":"9788937461187","c":"540884:20261023110738"},{"t":"주홍 글자","a":"너새니얼 호손","p":"민음사","i":"9788937461590","c":"540925:20261128110742"},{"t":"크리스마스 캐럴","a":"찰스 디킨스","p":"민음사","i":"9788937464577","c":"6793295:20261002122242"},{"t":"올리버 트위스트","a":"찰스 디킨스","p":"민음사","i":"9788937463518","c":"541107:20260307110840"}]],["19세기 후반","#3F8F4E",[{"t":"허클베리 핀의 모험","a":"마크 트웨인","p":"민음사","i":"9788937460067","c":"540772:20251213110801"},{"t":"지킬 박사와 하이드 씨","a":"스티븐슨","p":"민음사","i":"9788937464638","c":"6853590:20260827124527"},{"t":"죄와 벌","a":"도스토옙스키","p":"민음사","i":"9788937462849","c":"541018:20241122114046"},{"t":"사람은 무엇으로 사는가","a":"톨스토이","p":"민음사","i":"9788937464720","c":"7072994:20261101121846"}]],["20세기 초","#7B4BB0",[{"t":"변신·시골의사","a":"카프카","p":"민음사","i":"9788937460043","c":"540770:20250919110253"},{"t":"좁은 문","a":"앙드레 지드","p":"민음사","c":"546323:20221025150558"},{"t":"데미안","a":"헤르만 헤세","p":"민음사","i":"9788937460449","c":"540810:20261023110741"},{"t":"수레바퀴 아래서","a":"헤르만 헤세","p":"민음사","i":"9788937460500","c":"540816:20241113114441"},{"t":"도련님","a":"나쓰메 소세키","p":"민음사","i":"9788937464737","c":"7017839:20250912142300"},{"t":"달과 6펜스","a":"서머싯 몸","p":"민음사","i":"9788937460388","c":"540804:20261023110738"},{"t":"싯다르타","p":"민음사"},{"t":"위대한 개츠비","a":"피츠제럴드","p":"민음사","i":"9788937460753","c":"540841:20251204110720"}]],["전쟁과 그 뒤","#1F4F7A",[{"t":"동물농장","a":"조지 오웰","p":"민음사","i":"9788937460050","c":"540771:20261020110946"},{"t":"1984","a":"조지 오웰","p":"민음사","i":"9788937460777","c":"540843:20261017110652"},{"t":"이방인","a":"알베르 카뮈","p":"민음사","i":"9788937462665","c":"541097:20230907155524"},{"t":"페스트","a":"알베르 카뮈","p":"민음사","i":"9788937462672","c":"541101:20241128114055"},{"t":"노인과 바다","a":"헤밍웨이","p":"민음사","i":"9788937462788","c":"541126:20261015110728"},{"t":"호밀밭의 파수꾼","a":"샐린저","p":"민음사","i":"9788937460470","c":"540813:20261023110730"},{"t":"파리대왕","a":"윌리엄 골딩","p":"민음사","i":"9788937460197","c":"540785:20250711110630"}]],["보물섬","#D8A23A",[{"t":"오페라의 유령","a":"가스통 르루","p":"민음사","c":"547123:20220630125053"},{"t":"바스커빌가의 개","p":"민음사"},{"t":"우주 전쟁","p":"민음사"},{"t":"드라큘라","a":"브램 스토커","p":"민음사","i":"9788937464829","c":"7210521:20260708123855"},{"t":"멋진 신세계","p":"민음사"}]]]}};
const BN = {"mid": "<svg class=\"bnn\" viewBox=\"14 0 72 108\" aria-hidden=\"true\"><path d=\"M24 102 Q50 96 76 102\" fill=\"none\" stroke=\"#C9B89A\" stroke-width=\"3\" stroke-linecap=\"round\"/><g transform=\"translate(50 100) scale(1) translate(-50 -100)\"><path d=\"M30 66 L14 44 L10 47 M70 66 L86 44 L90 47\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M49 32 Q49 24 53 20\" fill=\"none\" stroke=\"#7A5A3A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M48 32 Q22 64 36 98 Q48 106 58 98 Q42 70 62 40 Q57 29 48 32 Z\" fill=\"#FFC21A\"/><circle cx=\"39\" cy=\"62\" r=\"5\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"1.8\"/><circle cx=\"51\" cy=\"60.5\" r=\"5\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"1.8\"/><line x1=\"44\" y1=\"61.5\" x2=\"46\" y2=\"61\" stroke=\"#1E1E1E\" stroke-width=\"1.8\"/><circle cx=\"39\" cy=\"62\" r=\"1.5\" fill=\"#1E1E1E\"/><circle cx=\"51\" cy=\"60.5\" r=\"1.5\" fill=\"#1E1E1E\"/><path d=\"M41 71 Q45 76 49 71\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M36 28 L38 14 L44 22 L50 10 L56 22 L62 14 L64 28 Z\" fill=\"#F0B323\"/><circle cx=\"50\" cy=\"10\" r=\"2.4\" fill=\"#F04E37\"/><circle cx=\"38\" cy=\"14\" r=\"2\" fill=\"#3A4FB8\"/><circle cx=\"62\" cy=\"14\" r=\"2\" fill=\"#3A4FB8\"/></g></svg>", "low": "<svg class=\"bnn\" viewBox=\"14 0 72 108\" aria-hidden=\"true\"><path d=\"M24 102 Q50 96 76 102\" fill=\"none\" stroke=\"#C9B89A\" stroke-width=\"3\" stroke-linecap=\"round\"/><g transform=\"translate(50 100) scale(0.82) translate(-50 -100)\"><path d=\"M28 72 L14 62 L12 66 M72 72 L86 62 L88 66\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M49 32 Q49 24 53 20\" fill=\"none\" stroke=\"#7A5A3A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M48 32 Q22 64 36 98 Q48 106 58 98 Q42 70 62 40 Q57 29 48 32 Z\" fill=\"#E4DA5A\"/><circle cx=\"39\" cy=\"62\" r=\"2.2\" fill=\"#1E1E1E\"/><circle cx=\"51\" cy=\"62\" r=\"2.2\" fill=\"#1E1E1E\"/><path d=\"M41 71 Q45 76 49 71\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M52.5 34 Q44 24 37 29 Q44 36 52.5 35 Z\" fill=\"#6CC46F\"/><path d=\"M52.5 33 Q60 22 67 27 Q60 35 52.5 34 Z\" fill=\"#5BB05E\"/></svg>", "high": "<svg class=\"bnn\" viewBox=\"14 0 72 108\" aria-hidden=\"true\"><path d=\"M24 102 Q50 96 76 102\" fill=\"none\" stroke=\"#C9B89A\" stroke-width=\"3\" stroke-linecap=\"round\"/><g transform=\"translate(50 100) scale(1) translate(-50 -100)\"><path d=\"M30 66 L14 44 L10 47 M70 66 L86 44 L90 47\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M49 32 Q49 24 53 20\" fill=\"none\" stroke=\"#7A5A3A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M48 32 Q22 64 36 98 Q48 106 58 98 Q42 70 62 40 Q57 29 48 32 Z\" fill=\"#FFC21A\"/><circle cx=\"39\" cy=\"62\" r=\"5\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"1.8\"/><circle cx=\"51\" cy=\"60.5\" r=\"5\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"1.8\"/><line x1=\"44\" y1=\"61.5\" x2=\"46\" y2=\"61\" stroke=\"#1E1E1E\" stroke-width=\"1.8\"/><circle cx=\"39\" cy=\"62\" r=\"1.5\" fill=\"#1E1E1E\"/><circle cx=\"51\" cy=\"60.5\" r=\"1.5\" fill=\"#1E1E1E\"/><path d=\"M41 71 Q45 76 49 71\" fill=\"none\" stroke=\"#1E1E1E\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M26 18 L50 9 L74 18 L50 27 Z\" fill=\"#1E1E1E\"/><path d=\"M38 23 L38 31 Q50 35 62 31 L62 23 L50 27 Z\" fill=\"#2E2E2E\"/><path d=\"M72 18 L74 34\" stroke=\"#F0B323\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M70 34 L78 34 L74 42 Z\" fill=\"#F0B323\"/></g></svg>"};

// ---------- 화면 ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const CN = { low: "초저", high: "초고", mid: "중등" };
const LN = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LK = ["가로 1", "가로 2", "가로 3", "세로 1", "세로 2", "세로 3", "대각선 ↘", "대각선 ↙"];
const norm = (s) => String(s || "").replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(/[^0-9a-zA-Z가-힣]/g, "").toLowerCase();
const coverUrl = (c) => { if (!c) return ""; const [id, ts] = c.split(":"); return "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=" + encodeURIComponent(`http://t1.daumcdn.net/lbook/image/${id}${ts ? `?timestamp=${ts}` : ""}`); };
const STAMP = (drop) => `<svg class="gbx-st${drop ? " drop" : ""}" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#B83F7A"><circle cx="50" cy="50" r="44" stroke-width="5"/><circle cx="50" cy="50" r="36" stroke-width="2"/></g><g fill="#B83F7A" font-family="sans-serif" font-weight="900" text-anchor="middle"><text x="50" y="47" font-size="16">고전</text><text x="50" y="67" font-size="16">빙고</text></g></svg>`;
const pool = (c) => COURSES[c].legs.flatMap(([nm, col, bs]) => bs.map((b) => ({ ...b, col, nm })));
const BOOK = {}; for (const c of Object.keys(COURSES)) { BOOK[c] = new Map(pool(c).map((b) => [b.t, b])); }
// v423: 다른 코스 책도 한 판에 섞어요 — 이 판 코스에 없으면 다른 코스에서 찾아요
const NEAR = { low: ["low", "high", "mid"], high: ["high", "mid", "low"], mid: ["mid", "high", "low"] };
const courseOf = (t, from) => NEAR[from || "low"].find((c) => BOOK[c].has(t)) || "";
const bookOf = (c, t) => { const oc = courseOf(t, c); return oc ? BOOK[oc].get(t) : null; };
// 칸 값: "제목" 또는 다른 코스 판본이면 "제목|mid" — 고른 탭이 판본이에요
const tOf = (v) => String(v || "").split("|")[0];
const edOf = (b, v) => { const e = String(v || "").split("|")[1]; return COURSES[e] && BOOK[e].has(tOf(v)) ? e : courseOf(tOf(v), b.course); };
const bkOf = (b, v) => { const e = edOf(b, v); return (e && BOOK[e].get(tOf(v))) || null; };
const ago = (t) => { const s = (Date.now() - Date.parse(t)) / 1000; if (s < 60) return "방금"; if (s < 3600) return `${Math.floor(s / 60)}분 전`; if (s < 86400) return `${Math.floor(s / 3600)}시간 전`; if (s < 172800) return "어제"; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };

let ctx = null, root = null, mine = [], loaded = false, fr = null, frAt = 0, frOpen = false, frPage = 0, prevLines = -1, prevKey = "", busy = false;
let cl = null; const db = () => cl; // v401: sbClient()는 Promise — 들어올 때 한 번 받아 둬요

function css() {
  if (document.getElementById("gbxCss")) return;
  const st = document.createElement("style"); st.id = "gbxCss";
  st.textContent = `
.gbx{--gf:var(--forest,#2F5D3A);--gs:var(--sage,#DDE5D3);--gl:#E2DCCF;--gp:#B83F7A;--gm:var(--muted,#6E776F)}
.gbx-kids{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}.gbx-kids button{min-height:36px;padding:0 13px;border-radius:18px;border:1px solid var(--gl);background:#fff;font:inherit;font-size:14px;font-weight:700;color:var(--ink);cursor:pointer}.gbx-kids button.on{background:var(--gf);border-color:var(--gf);color:#fff}
.gbx-cs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:4px 0 2px}
.gbx-cs button{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;padding:2px;border:0;background:none;font:inherit;color:var(--ink);cursor:pointer}
.gbx-cs button[aria-pressed=true] .bnn{border-color:var(--gf);background:var(--gs)}.gbx-cs button[aria-pressed=true] b{color:var(--gf)}
.gbx-cs .bnn{box-sizing:border-box;width:58px;height:58px;flex:none;padding:6px 10px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(60,50,30,.08);border:2px solid transparent}.gbx-cs b{font-size:13.5px}.gbx-cs small{font-size:10.5px;line-height:1.3;color:var(--gm)}
.gbx-guide{position:relative;background:#EEF3E8;border-radius:14px;padding:10px 12px;margin:10px 0 0;font-size:14px}.gbx-guide ol{margin:4px 0 2px;padding-left:20px}
.gbx-guide .ok{position:absolute;top:8px;right:8px;display:flex;align-items:center;gap:4px;border:1px solid #C9D8C1;background:#fff;color:var(--gf);border-radius:16px;min-height:30px;padding:0 10px;font:inherit;font-weight:700;font-size:13px;cursor:pointer}.gbx-guide .ok svg{width:14px;height:14px}
.gbx-bar{display:flex;align-items:center;gap:8px;margin:12px 2px 8px;flex-wrap:wrap}.gbx-bar b{flex:1;font-size:15px}.gbx-bar span{font-size:13px;color:var(--gm)}
.gbx-hint{font-size:13px;color:var(--gm);margin:-4px 2px 8px}
.gbx-board{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;position:relative}
.gbx-cell{position:relative;aspect-ratio:1/1;border-radius:10px;border:2px dashed #CFC7B6;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:4px;cursor:pointer;overflow:hidden;font:inherit;color:var(--ink)}
.gbx-cell.empty span{font-size:22px;color:#B8AF9C;line-height:1}.gbx-cell.empty small{font-size:11px;color:var(--gm)}
.gbx-cell.full{border:0;background:var(--c);color:#fff;box-shadow:0 2px 5px rgba(0,0,0,.16);padding:0}
.gbx-cell.full b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:6px;font-size:14px;line-height:1.25;word-break:keep-all;text-shadow:0 1px 2px rgba(0,0,0,.35)}
.gbx-cell.full img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center top}
.gbx-cell.free{border:0;background:repeating-linear-gradient(45deg,#FFF1CF 0 8px,#FBE7B5 8px 16px);color:#8A5A00}.gbx-cell.free b{font-size:15px}
.gbx-cell.read::after{content:"";position:absolute;inset:0;background:rgba(255,255,255,.28);z-index:2}
.gbx-st{position:absolute;right:3%;bottom:3%;width:70%;pointer-events:none;z-index:3;mix-blend-mode:multiply;opacity:.92;transform:rotate(-12deg)}
.gbx-st.drop{animation:gbxSlam .55s cubic-bezier(.55,0,.75,.35) both}
@keyframes gbxSlam{0%{transform:translate(20px,-120px) scale(2.4) rotate(-38deg);opacity:0}78%{transform:translate(0,0) scale(.9) rotate(-10deg);opacity:1}88%{transform:scale(1.06) rotate(-13deg)}100%{transform:rotate(-12deg)}}
.gbx-cell.line{box-shadow:0 0 0 3px var(--gp)}
.gbx-bingo{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%) scale(0);z-index:30;font-weight:900;font-size:46px;color:#B83F7A;text-shadow:3px 3px 0 #fff,-3px -3px 0 #fff,3px -3px 0 #fff,-3px 3px 0 #fff;pointer-events:none;white-space:nowrap}
.gbx-bingo.go{animation:gbxBg 1.4s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes gbxBg{0%{transform:translate(-50%,-50%) scale(0) rotate(-8deg);opacity:1}30%{transform:translate(-50%,-50%) scale(1.15) rotate(-6deg)}75%{opacity:1}100%{transform:translate(-50%,-70%) scale(1);opacity:0}}
.gbx-chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 2px 0}.gbx-chip{font-size:12px;font-weight:700;background:#F7E4EE;color:var(--gp);border-radius:20px;padding:3px 10px}.gbx-chip.off{background:#EEE9DD;color:var(--gm);font-weight:400}.gbx-chip.now{background:var(--gs);color:var(--gf)}
button.gbx-chip{border:0;font-family:inherit;cursor:pointer}button.gbx-chip.on{outline:2px solid currentColor}
.gbx-chip.old{border:1px dashed #C9B89A;background:#FBF8F1;color:#6B5320}
.gbx-bar .bbn .bnn{width:22px;height:32px;display:block}.gbx-bar b{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.gbx-oldt{font-style:normal;font-size:11px;font-weight:700;background:#F3EFE6;color:#8A6A2F;border-radius:6px;padding:2px 6px}
.gbx-vbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#FFF7E6;border:1px solid #F0D28E;border-radius:14px;padding:10px 12px;margin:12px 0 4px}.gbx-vbar b{flex:1;color:#8A5A00;font-size:14px}.gbx-vbar button{border:0;background:#2F5D3A;color:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.gbx-board.past .gbx-cell{cursor:default}
.gbx-cell .oc{position:absolute;left:4px;top:4px;z-index:4;font-style:normal;font-size:10px;font-weight:800;background:rgba(255,255,255,.92);color:#2F5D3A;border-radius:6px;padding:1px 5px}
.gbx-pcs{display:flex;gap:6px;padding:10px 14px 0}.gbx-pcs button{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid #E2DCCF;background:#fff;border-radius:16px;padding:8px 4px;font:inherit;font-size:13px;font-weight:700;color:#55605A;cursor:pointer;line-height:1.2}.gbx-pcs button small{display:block;font-size:11px;font-weight:600;opacity:.75}.gbx-pcs .bnn{box-sizing:border-box;width:46px;height:46px;padding:5px 8px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(60,50,30,.08);border:2px solid transparent}.gbx-pcs button.on{background:var(--gs);border-color:var(--gf);color:var(--gf)}.gbx-pcs button.on .bnn{border-color:var(--gf)}
.gbx-pcn{margin:8px 16px 0;font-size:12.5px;color:#2F5D3A;background:#EEF3E8;border-radius:10px;padding:6px 10px}
.gbx-act .recn{background:#EEF3E8;border-radius:12px;padding:10px 12px;line-height:1.5}
.gbx-fin{margin:12px 2px 0;background:#FFF7E6;border:1px solid #F0D28E;border-radius:14px;padding:12px;display:grid;gap:6px}.gbx-fin b{color:#8A5A00}.gbx-fin span{font-size:14px;color:#5B5340}
.gbx-btn{min-height:44px;border-radius:12px;border:0;background:var(--gf);color:#fff;font:inherit;font-weight:700;cursor:pointer;padding:0 16px}
.gbx-mini{min-height:34px;padding:0 10px;border-radius:10px;border:1px solid var(--gl);background:#fff;font:inherit;font-size:13px;font-weight:700;color:var(--ink);cursor:pointer}.gbx-mini.warn{color:#B33}
.gbx-sec{font-size:17px;color:var(--gf);margin:26px 2px 10px}
.gbx-teaser{display:block;width:100%;text-align:left;margin-top:14px;background:#fff;border:0;border-radius:16px;padding:12px 14px;font:inherit;font-size:14px;color:var(--ink);cursor:pointer;box-shadow:0 2px 10px rgba(60,50,30,.06)}.gbx-teaser small{color:var(--gm)}.gbx-teaser i{font-style:normal;color:var(--gf);font-weight:700;float:right}
.gbx-box{background:#fff;border-radius:22px;padding:14px;box-shadow:0 2px 10px rgba(60,50,30,.06)}
.gbx-frh{display:flex;align-items:baseline;gap:8px}.gbx-frh b{flex:1;font-size:15px}.gbx-frh small{color:var(--gm);font-size:12px}
.gbx-feed{list-style:none;padding:0;margin:8px 0 4px}.gbx-feed li{font-size:13.5px;padding:7px 10px;background:#FBF9F4;border:1px solid var(--gl);border-radius:10px;margin-bottom:6px}.gbx-feed li small{color:var(--gm);margin-left:6px}
.gbx-fr{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.gbx-fc{background:#FBF9F4;border:1px solid var(--gl);border-radius:14px;padding:10px}
.gbx-fc .who{display:flex;align-items:flex-start;gap:4px;flex-wrap:wrap;font-size:13px;font-weight:700;line-height:1.3}.gbx-fc .who small{width:100%;font-weight:400;color:var(--gm);font-size:11.5px}.gbx-fc .bnn{width:16px;height:24px;vertical-align:-6px}
.gbx-mg{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;margin:8px 0}
.gbx-mg i{aspect-ratio:1;border-radius:4px;background:#EEE9DD;display:grid;place-items:center;font-style:normal}
.gbx-mg i.r{background:var(--c)}.gbx-mg i.r::after{content:"";width:64%;height:64%;border:2px solid rgba(255,255,255,.92);border-radius:50%;box-sizing:border-box;transform:rotate(-12deg);background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/62% no-repeat}.gbx-mg i.f{background:#FBE7B5}.gbx-mg i.f::after{content:"⭐";font-size:10px}.gbx-mg i.p{background:#D9D2C3}
.gbx-fc .meta{font-size:12px;color:#4B544D}.gbx-fc .meta b{color:var(--gp)}
.gbx-heart{margin-top:6px;border:1px solid var(--gl);background:#fff;border-radius:20px;padding:3px 10px;font:inherit;font-size:12.5px;cursor:pointer;color:var(--ink)}.gbx-heart.on{background:#F7E4EE;border-color:#E8B6CF;color:var(--gp);font-weight:700}
.gbx-pg{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:12px}.gbx-pg span{font-size:14px;font-weight:700;color:var(--gf);min-width:48px;text-align:center}.gbx-pg button{min-height:40px;padding:0 16px;border-radius:12px;border:1px solid var(--gl);background:#fff;font:inherit;font-size:14px;font-weight:700;color:var(--gf);cursor:pointer}.gbx-pg button:disabled{opacity:.35;cursor:default}
.gbx-more{display:block;width:100%;margin-top:10px;min-height:42px;border-radius:12px;border:1px solid var(--gl);background:#fff;font:inherit;font-size:14px;font-weight:700;color:var(--gf);cursor:pointer}
.gbx-vis{display:flex;align-items:center;gap:10px;margin:14px 2px 0;font-size:14px}.gbx-vis label{flex:1}.gbx-vis small{color:var(--gm)}
.gbx-sw{appearance:none;-webkit-appearance:none;width:46px;height:28px;border-radius:14px;background:#CFC7B6;position:relative;cursor:pointer;transition:.2s;flex:none;margin:0}.gbx-sw::after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}.gbx-sw:checked{background:var(--gf)}.gbx-sw:checked::after{left:21px}
.gbx-empty{background:#fff;border-radius:22px;padding:24px 18px 18px;text-align:center}.gbx-empty .bnn{width:60px;height:88px}.gbx-empty b{display:block;font-size:17px;margin-top:6px}.gbx-empty p{font-size:14px;color:var(--gm);margin:6px 0 12px}
.gbx-msg{padding:24px 4px;color:var(--gm);font-size:14px;text-align:center}
dialog.gbx-sheet{border:0;padding:0;width:min(560px,100vw);max-width:100vw;max-height:86dvh;margin:auto auto 0;border-radius:20px 20px 0 0;background:var(--card,#FBF9F4);color:var(--ink)}
dialog.gbx-sheet::backdrop{background:rgba(20,24,20,.45)}
.gbx-ph{position:sticky;top:0;background:var(--card,#FBF9F4);padding:14px 16px 8px;border-bottom:1px solid #E2DCCF;display:flex;align-items:center;gap:8px;z-index:2}.gbx-ph b{flex:1}.gbx-ph button{border:0;background:#EEE9DD;width:34px;height:34px;border-radius:50%;font-size:16px;cursor:pointer;color:#444}
.gbx-pl{padding:6px 14px 24px}.gbx-pl h3{font-size:13px;margin:12px 0 6px;display:flex;align-items:center;gap:6px;color:#4B544D}.gbx-pl h3 i{width:10px;height:10px;border-radius:50%;display:inline-block}
.gbx-pl .bk{display:flex;flex-wrap:wrap;gap:6px}.gbx-pl .bk button{border:1px solid #E2DCCF;background:#fff;border-radius:10px;padding:6px 10px;font:inherit;font-size:13.5px;cursor:pointer;color:var(--ink)}.gbx-pl .bk button[disabled]{opacity:.38;cursor:default}
.gbx-act{display:grid;gap:8px;padding:14px 16px 22px}.gbx-act p{margin:0;font-size:14px;color:#4B544D}.gbx-act button{min-height:48px;border-radius:12px;border:0;font:inherit;font-weight:700;cursor:pointer}
.gbx-act .p{background:#2F5D3A;color:#fff}.gbx-act .g{background:#EEE9DD;color:var(--ink)}.gbx-act .r{background:#fff;color:#B33;border:1px solid #E2DCCF}
@media (min-width:700px){.gbx-board{max-width:420px;margin:0 auto}.gbx-fr{grid-template-columns:repeat(4,1fr)}.gbx-cs .bnn{width:64px;height:64px}}
@media (prefers-reduced-motion:reduce){.gbx-st.drop,.gbx-bingo.go{animation:none}}`;
  document.head.appendChild(st);
}

// ---------- 서버 ----------
let loadedFor = "";
async function loadMine(force) {
  if (loaded && !force && loadedFor === myId()) return;
  if (loadedFor !== myId()) { fr = null; course = ""; prevKey = ""; }
  loadedFor = myId();
  const { data, error } = await db().from("gb_bingo").select("*").eq("user_id", myId()).order("round");
  if (error) throw error;
  mine = data || []; loaded = true;
}
async function saveBoard(b) {
  const row = { user_id: myId(), kid: b.kid, kid_name: b.kid_name, grade: b.grade, course: b.course, round: b.round, cells: b.cells, marks: b.marks, stamped: b.stamped, lines: b.lines, done: b.done, public: b.public, updated_at: new Date().toISOString() };
  const { data, error } = await db().from("gb_bingo").upsert(row, { onConflict: "user_id,kid,course,round" }).select().single();
  if (error) throw error;
  const i = mine.findIndex((x) => x.id === data.id || (x.kid === data.kid && x.course === data.course && x.round === data.round));
  if (i >= 0) mine[i] = data; else mine.push(data);
  return data;
}
const addEv = (board_id, kind, title, n) => db().from("gb_bingo_ev").insert({ user_id: myId(), board_id, kind, title: String(title || "").slice(0, 80), n: n || 0 }).then(() => {}, () => {});
async function loadFriends(force) {
  if (fr && !force && Date.now() - frAt < 60000) return fr;
  const { data, error } = await db().rpc("gb_friends");
  if (error) throw error;
  fr = data || { boards: [], feed: [] }; frAt = Date.now();
  return fr;
}

// ---------- 아이 · 코스 · 판 ----------
const kidList = () => ctx.kids().filter((k) => !k.adult);
const curKid = () => { const ks = kidList(); return ks.find((k) => k.id === ctx.activeKid()) || null; };
// v423: 코스 동그라미 없이 아이마다 판 하나 — 학년 코스가 우리 판, 다른 코스에 만든 판은 '전에 만든 판'
const gradeCourse = (k) => { const g = ctx.gradeOf(k) || ""; return /^중|^고|졸업/.test(g) ? "mid" : /^초[4-6]/.test(g) ? "high" : "low"; };
function defCourse(k) {
  const gc = gradeCourse(k), bs = mine.filter((b) => b.kid === k.id);
  if (!bs.length || bs.some((b) => b.course === gc)) return gc;
  return bs.sort((a, b) => Date.parse(b.updated_at || 0) - Date.parse(a.updated_at || 0))[0].course;
}
let view = 0; // 0 = 지금 판, 숫자 = 다시 보는 완주 판 round
let course = "";
const boardsOf = (k, c) => mine.filter((b) => b.kid === k.id && b.course === c).sort((a, b) => a.round - b.round);
function current(k, c) {
  const bs = boardsOf(k, c), last = bs[bs.length - 1];
  if (last) return last;
  const cells = Array(9).fill(null); if (COURSES[c].free) cells[4] = "__free";
  return { id: null, kid: k.id, kid_name: k.nick || "", grade: ctx.gradeOf(k) || "", course: c, round: 1, cells, marks: [], stamped: [], lines: 0, done: false, public: LS.get("gbxPub", {})[k.id] !== false };
}
const usedBefore = (k, c, round) => new Set(boardsOf(k, c).filter((b) => b.round < round).flatMap((b) => b.cells.filter((t) => t && t !== "__free").map(tOf)));

// 책장 완독 기록과 맞추기: 이 코스 판의 바코드가 같거나, 제목이 같으면 (앞부분 같음 · 시리즈 제목 안에 들어 있음)
function recFor(c, v, doneOnly) {
  const t = tOf(v), e = String(v || "").split("|")[1], b = (COURSES[e] && BOOK[e].get(t)) || bookOf(c, t) || { t }, n = norm(t), rs = ctx.records();
  let hit = null;
  for (const r of rs) {
    if (doneOnly && !r.done) continue;
    if (b.i && r.isbn === b.i) return r;
    if (!hit && n.length > 1) { const m = norm(r.title); if (m === n || (m.startsWith(n) && m.length - n.length < 12) || (n.length >= 4 && m.includes(n))) hit = r; }
  }
  return hit;
}
function stampOf(b) {
  const out = [];
  b.cells.forEach((t, i) => { if (t === "__free" || (t && !b.marks.includes("!" + t) && (b.marks.includes(t) || recFor(b.course, t, true)))) out.push(i); });
  return out;
}
const linesOf = (st) => LN.filter((l) => l.every((i) => st.includes(i))).length;

// 도장 · 줄 · 완주를 다시 셈 — 바뀌었으면 저장하고 새 소식 남김
async function settle(b, anim) {
  const st = stampOf(b), ln = linesOf(st), full = b.cells.every((t) => t) && st.length === 9;
  { const k = kidList().find((x) => x.id === b.kid); if (k) { b.kid_name = k.nick || ""; b.grade = ctx.gradeOf(k) || ""; } }
  const old = new Set(b.stamped || []), oldLines = b.lines || 0, oldDone = !!b.done;
  const same = st.length === old.size && st.every((i) => old.has(i)) && ln === oldLines && full === oldDone;
  b.stamped = st; b.lines = ln; b.done = full;
  if (same && !b._dirty) return b;
  if (!b.cells.some((t) => t && t !== "__free") && !b.id) return b;
  delete b._dirty;
  const saved = await saveBoard(b);
  for (const i of st) if (!old.has(i) && b.cells[i] !== "__free") addEv(saved.id, "stamp", tOf(b.cells[i]), 0);
  if (ln > oldLines) addEv(saved.id, "bingo", "", ln);
  if (full && !oldDone) addEv(saved.id, "done", "", b.round);
  if (anim != null || ln > oldLines || (full && !oldDone)) bingoFx(ln > oldLines || (full && !oldDone) ? (full && !oldDone ? "완주!" : ln > 1 ? `빙고 ${ln}줄!` : "빙고!") : "");
  frAt = 0; loadFriends(true).then(paintFriends).catch(() => {});
  return saved;
}
function bingoFx(txt) {
  if (!txt) return;
  let g = root.querySelector(".gbx-bingo"); if (!g) { g = document.createElement("div"); g.className = "gbx-bingo"; root.appendChild(g); }
  g.textContent = txt; g.classList.remove("go"); void g.offsetWidth; setTimeout(() => g.classList.add("go"), 420);
}

// ---------- 고전 빙고 판 ----------
function cellHtml(b, t, i, on, drop) {
  const cl = on.has(i) ? " line" : "";
  if (t === "__free") return `<button type="button" class="gbx-cell free${cl}" data-i="${i}"><b>⭐<br>자유 고전</b><small style="font-size:10px">아무 고전 한 권</small></button>`;
  if (!t) return `<button type="button" class="gbx-cell empty" data-i="${i}"><span>＋</span><small>책 고르기</small></button>`;
  const tt = tOf(t), ed = edOf(b, t), bk = bkOf(b, t) || { t: tt, col: "#7E8780" }, r = b.stamped.includes(i), oc = ed && ed !== b.course ? ed : "";
  return `<button type="button" class="gbx-cell full${r ? " read" : ""}${cl}" data-i="${i}" style="--c:${bk.col}" aria-label="${esc(tt)}${r ? " · 도장" : ""}"><b>${esc(tt)}</b>${oc ? `<i class="oc">${CN[oc]}</i>` : ""}${bk.c ? `<img src="${esc(coverUrl(bk.c))}" alt="" loading="lazy" onerror="this.remove()">` : ""}${r ? STAMP(drop === i) : ""}</button>`;
}
async function paintBingo(drop) {
  const ks = kidList();
  if (!ks.length) { root.innerHTML = `<p class="gbx-msg">아이를 먼저 추가하면 고전 빙고를 시작할 수 있어요.</p>`; return; }
  let k = curKid();
  if (!k) { ctx.setKid(ks[0].id); k = curKid() || ks[0]; }
  const key = k.id;
  if (!course || prevKey !== key) { course = defCourse(k); prevLines = -1; view = 0; }
  prevKey = key;
  const cur = current(k, course), vb = view ? boardsOf(k, course).find((x) => x.round === view && x.done) : null;
  if (!vb) view = 0;
  const b = vb || cur;
  if (b.id && !vb) { try { await settle(b); } catch {} }
  const main = defCourse(k), others = Object.keys(COURSES).filter((c) => c !== course && (c === main || boardsOf(k, c).some((x) => x.cells.some((t) => t && t !== "__free"))));
  const on = new Set(LN.filter((l) => l.every((i) => b.stamped.includes(i))).flatMap((l) => l));
  const lines = LN.map((l, j) => l.every((i) => b.stamped.includes(i)) ? LK[j] : "").filter(Boolean);
  const filled = b.cells.filter((t) => t && t !== "__free").length, read = b.stamped.filter((i) => b.cells[i] !== "__free").length;
  const doneRounds = boardsOf(k, course).filter((x) => x.done).map((x) => x.round);
  const guide = !LS.get("gbxGuide", false);
  root.innerHTML = `
${ks.length > 1 ? `<div class="gbx-kids">${ks.map((x) => `<button type="button" data-k="${esc(x.id)}" class="${x.id === k.id ? "on" : ""}">${esc(x.nick || "아이")}${ctx.gradeOf(x) ? ` · ${esc(ctx.gradeOf(x))}` : ""}</button>`).join("")}</div>` : ""}
${guide ? `<div class="gbx-guide"><button type="button" class="ok" data-a="gok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5l10 -10"/></svg>알겠어요</button><b>처음이라면</b><ol><li>칸을 눌러 읽고 싶은 책을 골라요</li><li>다 읽으면 도장 꽝! 책장에도 완독으로 남아요</li><li>한 줄이 모이면 빙고, 9칸을 채우면 다음 판</li></ol></div>` : ""}
${vb ? `<div class="gbx-vbar"><b>🏅 ${b.round}판 완주 · 지난 판은 보기만 돼요</b><button type="button" data-pv="0">지금 판으로 돌아가기 ›</button></div>` : ""}
<div class="gbx-bar"><b><span class="bbn">${BN[course]}</span>${b.round}번째 판 · ${vb ? "완주 🏅" : "3×3"}${course !== main ? ` <i class="gbx-oldt">전에 만든 ${CN[course]} 판</i>` : ""}</b><span>고른 책 ${filled} · 읽은 책 ${read}</span></div>
${filled || vb ? "" : `<p class="gbx-hint">칸을 눌러 읽고 싶은 책을 골라요</p>`}
<div class="gbx-board${vb ? " past" : ""}">${b.cells.map((t, i) => cellHtml(b, t, i, on, drop)).join("")}</div>
<div class="gbx-chips">${lines.length ? lines.map((l) => `<span class="gbx-chip">🎉 ${l}</span>`).join("") : `<span class="gbx-chip off">아직 빙고 줄이 없어요</span>`}</div>
${b.done && !vb ? `<div class="gbx-fin"><b>🏅 한 판 완주!</b><span>9칸을 다 채웠어요. 안 읽은 책으로 다음 판을 만들어 볼까요?</span><button type="button" class="gbx-btn" data-a="next">다음 판 만들기 ›</button></div>` : ""}
<div class="gbx-chips">${doneRounds.map((r) => `<button type="button" class="gbx-chip${view === r ? " on" : ""}" data-pv="${r}">🏅 ${r}판 완주 · 보기</button>`).join("")}${cur.done ? "" : `<button type="button" class="gbx-chip now${vb ? "" : " on"}" data-pv="0">✏️ ${cur.round}판 하는 중</button>`}${others.map((c) => `<button type="button" class="gbx-chip old" data-oc="${c}">${c === main ? "↩︎ 우리 판으로" : `📂 전에 만든 ${CN[c]} 판`}</button>`).join("")}</div>
${b.done || vb ? "" : `<div class="gbx-bar" style="margin-top:12px"><button type="button" class="gbx-mini" data-a="auto">🎲 빈칸 자동으로 채우기</button>${b.cells.some((t, i) => t && t !== "__free" && !b.stamped.includes(i)) ? `<button type="button" class="gbx-mini" data-a="clear">안 읽은 칸 비우기</button>` : ""}</div>`}
<h3 class="gbx-sec">같이 하기</h3><div class="gbx-frwrap">${fr ? "" : `<p class="gbx-msg">친구들 판을 불러오는 중…</p>`}</div>`;
  if (fr) paintFriends();
  prevLines = b.lines;
}
const feedLine = (e) => `${e.mine ? "<b>우리 집</b>" : `<b>${esc(e.nick || "친구")}</b>님`} ${esc(e.kid_name || "")} · ${e.kind === "stamp" ? `「${esc(e.title)}」 도장 꽝!` : e.kind === "bingo" ? `빙고 ${e.n}줄! 🎉` : `${e.n}번째 판 완주! 🏅`}`;

// 시트 (책 고르기 · 칸 메뉴)
let sheet = null, sheetI = -1;
function openSheet(title, body) {
  if (!sheet) {
    sheet = document.createElement("dialog"); sheet.className = "gbx-sheet";
    sheet.innerHTML = `<div class="gbx-ph"><b></b><button type="button" data-a="x" aria-label="닫기">✕</button></div><div class="gbx-sb"></div>`;
    sheet.addEventListener("click", onSheet);
    sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
    document.body.appendChild(sheet);
  }
  sheet.querySelector(".gbx-ph b").textContent = title;
  sheet.querySelector(".gbx-sb").innerHTML = body;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
let pickC = "";
function pickList(b, pc) {
  const k = curKid(), gc = gradeCourse(k), c = pc || b.course; pickC = c;
  const used = new Set(b.cells.map(tOf)), done = usedBefore(k, b.course, b.round);
  const tabs = `<div class="gbx-pcs">${Object.keys(COURSES).map((x) => `<button type="button" data-pc="${x}" class="${x === c ? "on" : ""}">${BN[x]}<span>${CN[x]}${x === gc && ctx.gradeOf(k) ? `<small>${esc(ctx.gradeOf(k))}</small>` : ""}</span></button>`).join("")}</div>${c !== b.course ? `<p class="gbx-pcn">${CN[c]} 책도 이 판에 섞어 넣을 수 있어요</p>` : ""}`;
  openSheet("빙고판에 넣을 책 고르기", tabs + `<div class="gbx-pl">${COURSES[c].legs.map(([nm, col, bs]) => `<h3><i style="background:${col}"></i>${esc(nm)}</h3><div class="bk">${bs.map((x) => `<button type="button" data-t="${esc(x.t)}" ${used.has(x.t) || done.has(x.t) ? "disabled" : ""}>${done.has(x.t) ? "✓ " : ""}${esc(x.t)}</button>`).join("")}</div>`).join("")}</div>`);
}
let sheetB = null;
function cellMenu(b, i, ro) {
  const t = b.cells[i]; sheetB = b;
  if (t === "__free") { openSheet("⭐ 자유 고전", `<div class="gbx-act"><p>이 칸은 처음부터 도장이 찍혀 있어요. 따로 채우지 않아도 돼요.<br>목록에 없는 고전을 읽었다면 책장에 기록해 보세요!</p><button type="button" class="p" data-a="free">📖 목록 밖 고전 기록하기</button><button type="button" class="g" data-a="x">닫기</button></div>`); return; }
  if (!t) { if (b.done || ro) return; pickList(b); return; }
  if (ro) { const bk = bkOf(b, t) || { t: tOf(t) }, rec = recFor(b.course, t, false); openSheet(tOf(t), `<div class="gbx-act"><p>${esc(bk.p || "")}${bk.a ? ` · ${esc(bk.a)}` : ""}</p>${b.stamped.includes(i) ? `<p class="recn">🏅 ${b.round}번째 판에서 도장을 받은 책이에요</p>` : ""}${rec ? `<button type="button" class="p" data-a="rec">📚 책장 기록 보기</button>` : ""}<button type="button" class="g" data-a="x">닫기</button></div>`); return; }
  const bk = bkOf(b, t) || { t: tOf(t) }, r = b.stamped.includes(i), byMark = b.marks.includes(t), rec = recFor(b.course, t, true), skip = b.marks.includes("!" + t);
  const info = `${esc(bk.p || "")}${bk.a ? ` · ${esc(bk.a)}` : ""}${edOf(b, t) && edOf(b, t) !== b.course ? ` · ${CN[edOf(b, t)]} 목록` : ""}`, rinfo = rec ? `${esc(rec.title || tOf(t))}${rec.publisher ? ` · ${esc(rec.publisher)}` : ""}` : "";
  openSheet(tOf(t), `<div class="gbx-act"><p>${info}</p>${r
    ? (rec && !byMark ? `<p class="recn">📚 책장에 완독 기록이 있어서 도장이 찍혔어요<br><small>${rinfo}</small></p>` : "") + (byMark ? `<button type="button" class="g" data-a="unmark">도장 지우기</button>` : "") + (rec ? `<button type="button" class="g" data-a="rec">책장 기록 보기</button>` : `<button type="button" class="p" data-a="rec">📖 책장에도 기록하기</button>`) + (rec && !byMark && !b.done ? `<button type="button" class="g" data-a="skip">이 판에서 도장 빼기</button>` : "")
    : skip ? `<p class="recn">📚 책장 기록(${rinfo})이 있지만 이 판에서는 도장을 뺐어요</p><button type="button" class="p" data-a="unskip">도장 다시 찍기</button><button type="button" class="g" data-a="mark">이 책 다 읽었어요 · 도장 꽝!</button>`
    : `<button type="button" class="p" data-a="rec">📖 다 읽었어요 · 기록하고 도장 받기</button><button type="button" class="g" data-a="mark">기록 없이 도장만 꽝!</button>`}
${b.done ? "" : `<button type="button" class="g" data-a="change">다른 책으로 바꾸기</button><button type="button" class="r" data-a="remove">칸 비우기</button>`}</div>`);
}
async function onSheet(e) {
  const x = e.target.closest("button"); if (!x || busy) return;
  const k = curKid(); if (!k) return;
  const b = sheetB || current(k, course), t = b.cells[sheetI];
  if (x.dataset.a === "x") { sheet.close(); return; }
  if (x.dataset.a === "free") { sheet.close(); ctx.findBook?.(); return; }
  const run = async (fn, drop) => { busy = true; try { fn(); b._dirty = true; await settle(b, drop); } catch { alert("저장하지 못했어요. 인터넷 연결을 확인해 주세요."); } busy = false; sheet.close(); await paintBingo(drop); };
  if (x.dataset.pc) { pickList(b, x.dataset.pc); return; }
  if (x.dataset.t) { const v = pickC && pickC !== b.course ? `${x.dataset.t}|${pickC}` : x.dataset.t; await run(() => { b.cells[sheetI] = v; }); return; }
  const a = x.dataset.a, drop = (m) => m !== t && m !== "!" + t;
  if (a === "mark") await run(() => { b.marks = b.marks.filter(drop); b.marks.push(t); }, sheetI);
  else if (a === "unmark") await run(() => { b.marks = b.marks.filter((m) => m !== t); });
  else if (a === "skip") { await run(() => { b.marks = b.marks.filter(drop); b.marks.push("!" + t); }); ctx.toast?.("이 판에서만 도장을 뺐어요 · 책장 기록은 그대로예요"); }
  else if (a === "unskip") await run(() => { b.marks = b.marks.filter(drop); }, sheetI);
  else if (a === "change") { b.marks = b.marks.filter(drop); pickList(b); }
  else if (a === "remove") await run(() => { b.marks = b.marks.filter(drop); b.cells[sheetI] = null; });
  else if (a === "rec") {
    sheet.close();
    const bk = bkOf(b, t) || { t: tOf(t) }, ex = recFor(b.course, t, false);
    if (!b.id) { try { b._dirty = true; await settle(b); } catch {} }
    if (ex) ctx.openRecord({ existing: ex });
    else ctx.openRecord({ isbn: bk.i || null, book: { title: tOf(t), authors: bk.a ? [bk.a] : [], publisher: bk.p || "", cover: coverUrl(bk.c) } });
  }
}
let clr = 0;
async function onRoot(e) {
  const x = e.target.closest("button"); if (!x || busy) return;
  if (x.dataset.k) { ctx.setKid(x.dataset.k); course = ""; await paintBingo(); return; }
  if (x.dataset.oc) { course = x.dataset.oc; view = 0; prevLines = -1; await paintBingo(); return; }
  if (x.dataset.pv != null) { view = +x.dataset.pv; await paintBingo(); return; }
  if (x.dataset.i != null && x.classList.contains("gbx-cell")) { const k = curKid(); sheetI = +x.dataset.i; const pb = view ? boardsOf(k, course).find((y) => y.round === view) : null; cellMenu(pb || current(k, course), sheetI, !!pb); return; }
  if (x.dataset.h) { await heart(x); return; }
  const a = x.dataset.a, k = curKid();
  if (a === "gok") { LS.set("gbxGuide", true); x.closest(".gbx-guide").remove(); return; }
  if (a === "more") { frOpen = !frOpen; frPage = 0; paintFriends(); return; }
  if (a === "fpg") { frPage += Number(x.dataset.d) || 0; paintFriends(); root.querySelector(".gbx-frh")?.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
  if (a === "start") { root.closest("dialog")?.scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (!k) return;
  const b = current(k, course);
  if (a === "auto") {
    const used = new Set([...b.cells.map(tOf), ...usedBefore(k, course, b.round)]), left = pool(course).map((y) => y.t).filter((t) => !used.has(t));
    if (!b.cells.some((t) => !t)) return;
    busy = true; for (let i = 0; i < 9; i++) if (!b.cells[i] && left.length) b.cells[i] = left.splice(Math.floor(Math.random() * left.length), 1)[0];
    b._dirty = true; try { await settle(b); } catch { alert("저장하지 못했어요. 인터넷 연결을 확인해 주세요."); } busy = false; await paintBingo(); return;
  }
  if (a === "clear") {
    if (!clr) { clr = 1; x.textContent = "한 번 더 누르면 안 읽은 칸이 비워져요"; x.classList.add("warn"); setTimeout(() => { clr = 0; if (x.isConnected) { x.textContent = "안 읽은 칸 비우기"; x.classList.remove("warn"); } }, 3000); return; }
    clr = 0; busy = true; b.cells = b.cells.map((t, i) => t === "__free" || b.stamped.includes(i) ? t : null); { const keep = new Set(b.cells.filter(Boolean)); b.marks = b.marks.filter((m) => keep.has(String(m).replace(/^!/, ""))); } b._dirty = true;
    try { await settle(b); } catch {} busy = false; await paintBingo(); return;
  }
  if (a === "next") {
    const nb = current(k, course); const n = { ...nb, id: null, round: nb.round + 1, cells: Array(9).fill(null), marks: [], stamped: [], lines: 0, done: false };
    if (COURSES[course].free) n.cells[4] = "__free";
    mine.push(n); await paintBingo(); root.scrollIntoView({ block: "start", behavior: "smooth" }); return;
  }
}

// ---------- 같이 하기 ----------
async function heart(x) {
  const id = x.dataset.h, bd = fr?.boards.find((y) => y.id === id); if (!bd) return;
  bd.liked = !bd.liked; bd.hearts += bd.liked ? 1 : -1; paintFriends();
  const q = bd.liked ? db().from("gb_bingo_like").insert({ board_id: id, user_id: myId() }) : db().from("gb_bingo_like").delete().eq("board_id", id).eq("user_id", myId());
  const { error } = await q; if (error) { bd.liked = !bd.liked; bd.hearts += bd.liked ? 1 : -1; paintFriends(); }
}
function paintFriends() {
  const box = root?.querySelector(".gbx-frwrap"); if (!box) return;
  const myIds = new Set(mine.map((b) => b.id)), all = (fr?.boards || []).filter((b) => !myIds.has(b.id)), feed = fr?.feed || [];
  const k = curKid(), pub = k ? (mine.some((b) => b.kid === k.id) ? mine.filter((b) => b.kid === k.id).every((b) => b.public) : LS.get("gbxPub", {})[k.id] !== false) : true;
  const vis = k ? `<div class="gbx-vis" style="margin-bottom:6px"><label for="gbxVis">${esc(k.nick || "우리 아이")} 판을 친구들에게 보이기<br><small>별칭으로만 보여요. 끄면 나만 봐요.</small></label><input type="checkbox" class="gbx-sw" id="gbxVis" ${pub ? "checked" : ""}></div>` : "";
  if (!all.length && !feed.length) {
    box.innerHTML = `<div class="gbx-empty">${BN.high}<b>아직 함께하는 친구가 없어요</b><p>우리 아이가 첫 번째로 시작해 볼까요?<br>우리 아이가 도장을 찍으면 여기에 제일 먼저 보여요.</p><button type="button" class="gbx-btn" data-a="start" style="width:100%">위 빙고판에서 책 고르기</button></div>${vis}`;
    return;
  }
  const FPG = 8, pages = Math.max(1, Math.ceil(all.length / FPG)); frPage = Math.min(Math.max(frPage, 0), pages - 1);
  const L = frOpen ? all.slice(frPage * FPG, frPage * FPG + FPG) : all.slice(0, 4);
  box.innerHTML = `<div class="gbx-box"><div class="gbx-frh"><b>고전 빙고 친구들</b><small>${all.length}명</small></div>
${feed.length ? `<ul class="gbx-feed">${feed.slice(0, 5).map((e) => `<li>${feedLine(e)}<small>${ago(e.created_at)}</small></li>`).join("")}</ul>` : ""}
${all.length ? `<div class="gbx-fr">${L.map((f) => {
    const st = new Set(f.stamped || []);
    return `<div class="gbx-fc"><div class="who"><span>${BN[f.course] || ""}</span>${esc(f.nick || "친구")} · ${esc(f.kid_name || "")}<small>${CN[f.course] || ""}${f.grade ? ` · ${esc(f.grade)}` : ""} · ${f.round}번째 판</small></div><div class="gbx-mg">${(f.cells || []).concat(Array(9).fill(null)).slice(0, 9).map((t, j) => t === "__free" ? `<i class="f"></i>` : st.has(j) ? `<i class="r" style="--c:${(BOOK[f.course]?.get(tOf(t)) || bookOf(f.course, tOf(t)) || {}).col || "#7E8780"}"></i>` : t ? `<i class="p" title="${esc(tOf(t))}"></i>` : `<i></i>`).join("")}</div><div class="meta">도장 ${[...st].filter((j) => f.cells[j] !== "__free").length} · 빙고 <b>${f.lines}줄</b>${f.finished ? ` · 🏅${f.finished}` : ""}</div><button type="button" class="gbx-heart${f.liked ? " on" : ""}" data-h="${f.id}">${f.liked ? "♥" : "♡"} 응원 ${f.hearts}</button></div>`;
  }).join("")}</div>${frOpen && pages > 1 ? `<div class="gbx-pg"><button type="button" data-a="fpg" data-d="-1"${frPage ? "" : " disabled"}>‹ 이전</button><span>${frPage + 1} / ${pages}</span><button type="button" data-a="fpg" data-d="1"${frPage < pages - 1 ? "" : " disabled"}>다음 ›</button></div>` : ""}${all.length > 4 ? `<button type="button" class="gbx-more" data-a="more">${frOpen ? "접기 ▲" : `친구들 더 보기 (${all.length - 4}명) ▼`}</button>` : ""}` : `<p class="gbx-msg">친구들 판이 곧 여기에 보여요.</p>`}</div>${vis}`;
}
async function onVis(e) {
  if (e.target.id !== "gbxVis") return;
  const k = curKid(); if (!k) return;
  const on = e.target.checked, m = LS.get("gbxPub", {}); m[k.id] = on; LS.set("gbxPub", m);
  for (const b of mine) if (b.kid === k.id) b.public = on;
  if (mine.some((b) => b.kid === k.id && b.id)) {
    const { error } = await db().from("gb_bingo").update({ public: on }).eq("user_id", myId()).eq("kid", k.id);
    if (error) { alert("바꾸지 못했어요. 인터넷 연결을 확인해 주세요."); e.target.checked = !on; return; }
  }
  try { await loadFriends(true); } catch {} paintFriends();
}

// ---------- 밖에서 부르는 것 ----------
export async function gbPane(el, c) {
  ctx = c; css();
  try { cl = cl || await sbClient(); } catch {}
  if (root !== el) { root = el; el.classList.add("gbx"); el.addEventListener("click", onRoot); el.addEventListener("change", onVis); }
  if (!myId()) { el.innerHTML = `<p class="gbx-msg">로그인하면 고전 빙고에 함께할 수 있어요.</p>`; return; }
  el.innerHTML = `<p class="gbx-msg">불러오는 중…</p>`;
  try { await loadMine(); } catch { el.innerHTML = `<p class="gbx-msg">불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>`; return; }
  frOpen = false;
  await paintBingo();
  loadFriends(true).then(() => { const top = (fr.feed || []).find((e) => !e.mine); if (top) LS.set("gbxSeen", top.created_at); paintFriends(); }).catch(() => { const b = root.querySelector(".gbx-frwrap"); if (b) b.innerHTML = `<p class="gbx-msg">친구들 판을 불러오지 못했어요.</p>`; });
}
// 고전 빙고 탭 빨간 점: 다른 집 새 소식이 마지막으로 본 뒤에 생겼으면
export async function gbDot(c) {
  ctx = ctx || c;
  try { cl = cl || await sbClient(); } catch { return false; }
  try { const f = await loadFriends(); const top = (f.feed || []).find((e) => !e.mine); return !!top && Date.parse(top.created_at) > Date.parse(LS.get("gbxSeen", "1970-01-01")); } catch { return false; }
}
// 기록 화면을 닫고 돌아오면 판을 다시 그려서 책장 완독을 도장으로
export async function gbRefresh() { if (root?.isConnected && root.querySelector(".gbx-board")) await paintBingo(); }
export function gbReset() { mine = []; loaded = false; fr = null; course = ""; prevKey = ""; }
export async function gbAdminStats() {
  cl = cl || await sbClient();
  const { data, error } = await db().rpc("admin_gb_stats"); if (error) throw error;
  const s = data || {};
  return `<details class="cn-st"><summary><b>고전 빙고</b> <small>아이 ${s.kids || 0}명 · 집 ${s.fams || 0} · 판 ${s.boards || 0} · 도장 ${s.stamps || 0} · 빙고 ${s.lines || 0}줄 · 완주 ${s.done || 0}</small></summary><p class="aw-h">코스별 판: 초저 ${s.by?.low || 0} · 초고 ${s.by?.high || 0} · 중등 ${s.by?.mid || 0} · 공개 판 ${s.pub || 0} · 최근 7일 도장 ${s.week || 0}</p></details>`;
}
