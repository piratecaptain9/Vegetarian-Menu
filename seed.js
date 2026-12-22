/* 首批資料。食材：代碼|名稱|別名|分類|產季月份|可食率%|預估價(元/公斤)|標籤
   標籤：E 含蛋、D 含奶、C 需查成分（市售品可能含五辛）
   產季與價格都是起始預估值，請依實際狀況修改。 */
(function (g) {
const ING = `
cabbage|高麗菜|甘藍,包菜|葉菜|11-4|85|35|
napa|大白菜|包心白菜,結球白菜,白菜|葉菜|11-3|88|35|
spinach|菠菜|菠薐菜,菠稜菜|葉菜|11-3|85|60|
bokchoy|青江菜|青江白菜,湯匙菜|葉菜|10-4|88|45|
waterspinach|空心菜|蕹菜,應菜|葉菜|4-10|80|45|
celery|芹菜|旱芹|葉菜|11-4|70|70|
basil|九層塔|羅勒|辛香料|4-10|65|180|
coriander|香菜|芫荽|辛香料|11-4|80|200|
toona|香椿醬|香椿|辛香料|1-12|100|350|C
ginger|薑|老薑,嫩薑,生薑|辛香料|1-12|90|120|
chili|辣椒|紅辣椒|辛香料|1-12|90|150|
radish|白蘿蔔|菜頭,蘿蔔|根莖|11-3|85|25|
carrot|紅蘿蔔|胡蘿蔔,甘筍|根莖|12-4|88|35|
potato|馬鈴薯|洋芋,土豆|根莖|12-3|85|45|
sweetpotato|地瓜|番薯,甘藷|根莖|12-3|88|45|
taro|芋頭|芋仔|根莖|9-3|80|100|
burdock|牛蒡||根莖|3-6|85|80|
lotusroot|蓮藕|藕|根莖|7-11|85|110|
yam|山藥|淮山|根莖|10-3|85|120|
bamboo|竹筍|綠竹筍,筍子|根莖|5-10|55|120|
waterchestnut|荸薺|馬蹄|根莖|12-3|75|130|
cauliflower|花椰菜|白花椰菜,花菜|花果|11-3|70|50|
broccoli|青花菜|綠花椰菜,西蘭花|花果|11-3|70|70|
loofah|絲瓜|菜瓜|花果|4-9|78|45|
wintermelon|冬瓜||花果|4-10|80|25|
pumpkin|南瓜|金瓜|花果|3-10|85|40|
cucumber|小黃瓜|花胡瓜,青瓜|花果|4-10|95|55|
tomato|番茄|牛番茄,蕃茄|花果|11-4|95|65|
cherrytomato|小番茄|聖女番茄,玉女番茄|花果|11-4|98|110|
bellpepper|彩椒|甜椒|花果|11-4|85|110|
corn|玉米|玉蜀黍|花果|10-4|60|55|
babycorn|玉米筍||花果|1-12|95|160|
greenbean|四季豆|敏豆|豆菜|10-4|93|90|
sugarpea|甜豆|甜豆莢|豆菜|11-3|93|180|
edamame|毛豆仁|毛豆|豆菜|1-12|100|110|
sprout|豆芽菜|綠豆芽|豆菜|1-12|95|35|
kingoyster|杏鮑菇||菇蕈|1-12|97|110|
shiitake|鮮香菇|香菇|菇蕈|1-12|90|180|
enoki|金針菇||菇蕈|1-12|85|80|
shimeji|鴻喜菇||菇蕈|1-12|92|160|
woodear|黑木耳|木耳|菇蕈|1-12|95|90|
drymushroom|乾香菇|香菇,冬菇|乾貨|1-12|100|900|
snowfungus|白木耳|銀耳|乾貨|1-12|100|600|
lotusseed|蓮子||乾貨|1-12|100|500|
gordon|芡實||乾貨|1-12|100|300|
poria|茯苓||乾貨|1-12|100|400|
barley|薏仁|薏米|乾貨|1-12|100|120|
redbean|紅豆||乾貨|1-12|100|130|
mungbean|綠豆||乾貨|1-12|100|90|
peanut|花生|花生仁,土豆仁|乾貨|1-12|100|150|
pinenut|松子||乾貨|1-12|100|1200|
goji|枸杞||乾貨|1-12|100|450|
reddate|紅棗||乾貨|1-12|100|350|
kelp|海帶|昆布|乾貨|1-12|100|120|
nori|海苔|紫菜|乾貨|1-12|100|1500|C
preserved|蘿蔔乾|菜脯|乾貨|1-12|100|120|
sesame|白芝麻|芝麻|乾貨|1-12|100|250|
sago|西谷米|西米|乾貨|1-12|100|90|
plum|話梅|梅子|乾貨|1-12|100|400|
gluten|麵筋|麵輪|豆製品|1-12|100|200|C
tofu|板豆腐|豆腐|豆製品|1-12|100|50|
softtofu|嫩豆腐|盒裝豆腐,豆腐|豆製品|1-12|100|60|
driedtofu|豆干|豆乾|豆製品|1-12|100|110|C
tofushred|干絲|豆干絲|豆製品|1-12|100|100|
beanskin|豆包|生豆包,豆皮|豆製品|1-12|100|180|
friedtofu|油豆腐||豆製品|1-12|100|90|
fermented|豆腐乳|腐乳|豆製品|1-12|100|200|C
miso|味噌||調味料|1-12|100|120|C
egg|雞蛋|蛋|蛋奶|1-12|88|85|E
milk|鮮奶|牛奶|蛋奶|1-12|100|95|D
rice|白米|米,蓬萊米|米麵粉類|1-12|100|55|
stickyrice|糯米|長糯米|米麵粉類|1-12|100|70|
noodle|麵條|白麵,陽春麵|米麵粉類|1-12|100|60|
ricenoodle|米粉||米麵粉類|1-12|100|110|
glassnoodle|冬粉|粉絲|米麵粉類|1-12|100|160|
flour|麵粉|中筋麵粉|米麵粉類|1-12|100|40|
starch|地瓜粉|太白粉,樹薯粉|米麵粉類|1-12|100|60|
pineapple|鳳梨|旺來|水果|3-7|60|45|
orange|柳橙|柳丁|水果|11-2|70|40|
guava|芭樂|番石榴|水果|1-12|92|55|
strawberry|草莓||水果|12-3|95|300|
watermelon|西瓜||水果|5-8|60|25|
mango|芒果||水果|5-8|65|80|
coconutmilk|椰奶|椰漿|調味料|1-12|100|150|C
oil|食用油|沙拉油,油|調味料|1-12|100|80|
sesameoil|麻油|胡麻油,黑麻油|調味料|1-12|100|300|
soysauce|醬油||調味料|1-12|100|90|
veggieoyster|素蠔油|香菇素蠔油|調味料|1-12|100|120|C
beanpaste|甜麵醬|黑豆瓣醬|調味料|1-12|100|130|C
ketchup|番茄醬||調味料|1-12|100|90|C
vinegar|醋|白醋,烏醋|調味料|1-12|100|60|C
sugar|砂糖|糖,冰糖|調味料|1-12|100|40|
salt|鹽||調味料|1-12|100|20|
pepper|白胡椒粉|胡椒粉|調味料|1-12|100|500|
fivespice|五香粉||調味料|1-12|100|500|C
`;
/* 料理：代碼|名稱|類別|模式(T桌菜 B自助)|成品重g|食材(代碼:淨重g)|內含料理(代碼:倍數)|做法(；分隔)|備註|參考連結
   份量一律以 1 桌 10 人為基準。 */
const DISH = `
base-stock|素高湯|高湯醬料|TB|3000|radish:400 carrot:200 corn:300 drymushroom:30 kelp:30||蔬菜洗淨切大塊，乾香菇和海帶先泡水；全部放入 3.5 公升冷水，煮滾後轉小火；小火煮約 50 分鐘，海帶在煮滾 10 分鐘後先取出；過濾即可使用|可一次多煮，放涼後分裝冷凍|
base-sauce|香菇素燥|高湯醬料|TB|700|driedtofu:300 drymushroom:50 oil:60 soysauce:80 sugar:15 pepper:2 fivespice:2||香菇泡軟切小丁，豆干切小丁，香菇水留用；油燒熱，小火煸香菇丁到金黃；加入豆干炒到微焦；加醬油、糖和香料炒香；倒入香菇水和 300ml 水，小火燜 20 分鐘收汁|可拌麵、拌飯或拌燙青菜|
fry-kingoyster|酥炸杏鮑菇|炸物|TB|700|kingoyster:800 egg:55 starch:200 salt:6 pepper:3 oil:250||杏鮑菇切滾刀塊，用鹽和胡椒抓醃 10 分鐘；擠掉多餘水分後拌入蛋液；裹上地瓜粉，靜置到粉吸濕反潮；170°C 炸到淺金黃撈起；油溫升到 190°C，回炸 20 秒逼油|油量為預估耗油，實際油鍋需另備|
fry-sweetpotato|炸地瓜條|炸物|TB|700|sweetpotato:900 starch:60 oil:200 plum:5||地瓜去皮切成粗細一致的條狀；泡水 10 分鐘後徹底擦乾；薄薄沾一層粉；160°C 炸到熟軟，再以 185°C 回炸到酥；撒上磨碎的話梅粉或鹽|大小一致才會同時熟|
fry-taroball|炸芋丸|炸物|TB|750|taro:700 starch:120 sugar:60 oil:180||芋頭切片蒸 30 分鐘到熟透；趁熱壓成泥，加糖和粉拌勻；搓成 20 到 30 顆小丸；150°C 下鍋慢炸到浮起；升溫炸到表面金黃|芋泥太乾時加少許油，不要加太多水|
fry-burdock|酥炸牛蒡絲|炸物|TB|450|burdock:600 starch:120 sesame:15 salt:5 oil:180||牛蒡刷洗去皮後切細絲，泡醋水防變黑；瀝乾並擦去水分；分次拌入地瓜粉；170°C 分批炸到酥，用筷子撥散；撒鹽和白芝麻|一次不要下太多，容易結團|
fry-tofu|椒鹽豆腐|炸物|TB|900|tofu:1200 starch:100 pepper:4 salt:7 chili:15 coriander:15 oil:180||豆腐切塊，用紙巾壓乾水分；均勻沾粉；180°C 炸到外皮金黃；另起鍋炒香辣椒末；放回豆腐，撒椒鹽和香菜拌勻|不吃辣可省略辣椒|
fry-lotus|椒鹽蓮藕杏鮑菇|炸物|TB|750|lotusroot:500 kingoyster:400 flour:120 pepper:4 salt:7 chili:15 oil:200||蓮藕去皮切薄片，杏鮑菇切塊；分別沾上薄粉；蓮藕先炸到金黃撈起，再炸杏鮑菇；炒香辣椒後放回所有材料；撒椒鹽拌勻|參考食譜原有蔥花，已調整為不使用|https://collection.news/appledaily/articles/XROOVOWYV5BBHJGM6WSZBKMLEY
fry-vegcake|炸蔬菜餅|炸物|TB|850|cabbage:350 carrot:150 corn:150 flour:250 egg:110 salt:7 pepper:2 oil:180||蔬菜切細絲，玉米取粒；加鹽拌勻，出水後稍微擠乾；加入蛋和麵粉拌成濃糊；用湯匙舀入 170°C 油鍋整成圓餅；兩面炸到金黃|蔬菜先擠水，成品比較酥|
fry-shiitake|炸香菇|炸物|TB|550|shiitake:700 flour:120 starch:80 salt:5 pepper:3 oil:200||鮮香菇去蒂，大朵的切半；麵粉、地瓜粉加冰水 180ml 調成麵糊；香菇沾糊；175°C 炸 2 到 3 分鐘；撒胡椒鹽|香菇洗後務必擦乾，避免油爆|
fry-beanroll|海苔豆包卷|炸物|TB|750|beanskin:700 nori:20 carrot:120 flour:60 soysauce:20 pepper:3 oil:180||豆包攤開，抹少許醬油和胡椒；鋪上海苔和紅蘿蔔絲後捲緊；用麵糊封口，蒸 8 分鐘定型；放涼後 170°C 炸到金黃；切段擺盤|可前一天先蒸好冷藏|
veg-cabbage|薑絲炒高麗菜|時蔬|TB|1000|cabbage:1200 carrot:80 ginger:20 oil:40 salt:8||高麗菜剝成片洗淨，紅蘿蔔和薑切絲；熱油爆香薑絲；先下紅蘿蔔炒軟；放入高麗菜和少許水，大火快炒；加鹽調味，稍軟即起鍋|大量製作要分鍋炒，避免出水變黃|
veg-spinach|薑絲炒菠菜|時蔬|TB|800|spinach:1200 ginger:20 oil:40 salt:7 goji:10||菠菜切段，梗和葉分開；熱油爆香薑絲；先下菜梗炒 30 秒；再下菜葉大火炒軟；加鹽和泡軟的枸杞即可|菠菜縮水多，備料要抓足|
veg-broccoli|彩椒青花菜|時蔬|TB|1000|broccoli:900 bellpepper:200 shimeji:150 ginger:10 oil:35 salt:8||青花菜切小朵，彩椒切塊；青花菜滾水汆燙 1 分鐘後瀝乾；炒香薑片和鴻喜菇；放入青花菜和彩椒拌炒；加鹽調味|自助式可少炒一點，保溫時會繼續變軟|
veg-cauliflower|清炒花椰菜|時蔬|TB|1000|cauliflower:1000 carrot:100 woodear:80 ginger:15 oil:35 salt:8||花椰菜切小朵洗淨；紅蘿蔔和木耳切片；炒香薑片後放入紅蘿蔔；加花椰菜和 150ml 水，加蓋燜 3 分鐘；加入木耳和鹽炒勻||
veg-loofah|枸杞絲瓜|時蔬|TB|1000|loofah:1300 ginger:20 goji:12 oil:30 salt:6||絲瓜去皮切塊；爆香薑絲；放入絲瓜翻炒後加蓋；小火燜到出水變軟；加枸杞和鹽|最後才放鹽，較不易變黑|
veg-waterspinach|腐乳空心菜|時蔬|TB|850|waterspinach:1200 fermented:50 ginger:15 chili:10 oil:40||空心菜切段，梗葉分開；腐乳加少許水調開；爆香薑絲和辣椒；先炒梗再下葉，大火快炒；倒入腐乳汁拌勻|腐乳已有鹹味，先試味再加鹽|
veg-greenbean|乾煸四季豆|時蔬|TB|750|greenbean:900 preserved:40 drymushroom:20 ginger:15 oil:80 soysauce:20 sugar:6||四季豆去頭尾和粗絲，擦乾；用較多油煎炸到表皮起皺後撈起；炒香香菇末、薑末和蘿蔔乾；放回四季豆，加醬油和糖；炒到湯汁收乾|四季豆必須完全煮熟|
veg-bokchoy|香菇青江菜|時蔬|TB|1000|bokchoy:1000 drymushroom:40 veggieoyster:40 ginger:10 oil:30 starch:10||香菇泡軟，青江菜對半切；青江菜汆燙後排盤；炒香薑片和香菇；加香菇水和素蠔油燒 5 分鐘；勾薄芡淋在菜上|適合桌菜擺盤|
veg-napa|白菜滷|時蔬|TB|1500|napa:1500 drymushroom:30 woodear:100 carrot:100 beanskin:150 oil:50 soysauce:30 salt:6||大白菜切大塊，香菇泡軟切絲；豆包煎到金黃後切條；炒香香菇，加入紅蘿蔔和木耳；放入白菜和香菇水，加蓋小火燜 25 分鐘；加入豆包，再煮 5 分鐘調味|適合提前做，復熱更入味|
veg-sugarpea|玉米筍炒甜豆|時蔬|TB|850|sugarpea:500 babycorn:300 carrot:100 ginger:10 oil:30 salt:7||甜豆撕去粗絲，玉米筍斜切；全部汆燙 1 分鐘；爆香薑片；放入所有材料大火快炒；加鹽即可||
sig-cabbageroll|高麗菜捲|手路菜|TB|1500|cabbage:900 tofu:500 drymushroom:30 waterchestnut:150 carrot:100 starch:40 veggieoyster:40 salt:7 pepper:2||高麗菜葉整片燙軟，削薄粗梗；豆腐壓碎擠水，加入香菇、荸薺和紅蘿蔔末；加粉和調味拌成餡；用菜葉包緊成 20 捲；大火蒸 15 分鐘，倒出湯汁加素蠔油勾芡淋上|可前一天包好冷藏，當天再蒸|
sig-lionhead|紅燒素獅子頭|手路菜|TB|1600|tofu:700 waterchestnut:200 beanskin:150 drymushroom:25 taro:200 celery:40 starch:80 napa:600 soysauce:60 oil:120 pepper:2||豆腐壓乾，與切碎的荸薺、豆包、香菇、芋頭、芹菜拌勻；加粉和胡椒，捏成 10 顆丸子；煎或炸到表面金黃定型；鍋底鋪大白菜，放上丸子；加醬油和水，小火燒 25 分鐘|參考食譜為清蒸，這裡改成紅燒|https://health.udn.com/health/story/120704/4460843
sig-buddhajump|素佛跳牆|手路菜|T|2500|taro:400 drymushroom:50 kingoyster:300 bamboo:200 napa:500 friedtofu:200 lotusseed:60 reddate:30 soysauce:50 oil:100|base-stock:0.6|芋頭切塊炸到表面金黃；香菇、杏鮑菇煸香；甕底鋪大白菜，依序排入所有材料；加入素高湯和醬油，淹過食材；蒸或小火燉 1.5 小時|工序多，建議提前一天備料|
sig-threecup|三杯杏鮑菇|手路菜|TB|900|kingoyster:1100 ginger:60 basil:40 chili:15 sesameoil:50 soysauce:60 sugar:20||杏鮑菇切滾刀塊，乾煸到出水微焦；麻油小火煸老薑片到捲起；放入杏鮑菇，加醬油、糖和少許水；中火燒到收汁；關火前拌入九層塔|參考食譜有蔥蒜和米酒，已調整為不使用|https://collection.news/appledaily/articles/BLB6QFVGQ3Q6NVPFH776CRSAHQ
sig-hakka|素客家小炒|手路菜|TB|850|driedtofu:400 beanskin:200 kingoyster:250 celery:150 preserved:40 ginger:20 chili:15 soysauce:30 veggieoyster:30 oil:60 pepper:2||豆干切片，豆包和杏鮑菇切條；冷油下豆干和豆包，小火煸到焦香；加入蘿蔔乾、杏鮑菇和薑絲煸香；加醬油、素蠔油和少許水；最後放芹菜和辣椒，大火炒到收乾|杏鮑菇會縮，切粗一點|https://health.tvbs.com.tw/life/348268
sig-radish|紅燒蘿蔔|手路菜|TB|1500|radish:1300 carrot:200 friedtofu:250 drymushroom:25 ginger:15 soysauce:70 sugar:20||蘿蔔去皮切厚塊，先水煮 10 分鐘去澀；煸香薑片和香菇；放入所有材料，加醬油、糖和水淹過；小火燉 40 分鐘；關火燜 20 分鐘入味|前一天做好更入味|
sig-tofu|紅燒豆腐|手路菜|TB|1300|tofu:1100 shiitake:100 carrot:80 edamame:80 ginger:10 veggieoyster:50 oil:60 starch:10||豆腐切厚片，煎到兩面金黃；炒香薑片和香菇；加入紅蘿蔔、毛豆和 300ml 水；放回豆腐，加素蠔油小火燒 8 分鐘；勾薄芡||
sig-sweetsour|糖醋豆包|手路菜|TB|1000|beanskin:600 bellpepper:200 pineapple:200 starch:80 ketchup:100 vinegar:50 sugar:50 oil:150||豆包切塊，沾粉炸到金黃；炒軟彩椒；加入番茄醬、醋、糖和水煮滾；放入鳳梨和豆包；快速翻勻，讓醬汁裹上|上桌前再拌醬，才能維持酥脆|
sig-goldentofu|素蟹黃豆腐|手路菜|TB|1500|softtofu:1000 carrot:250 egg:165 edamame:60 ginger:15 oil:40 salt:8 starch:20||紅蘿蔔蒸熟後壓成泥；炒香薑末，加入紅蘿蔔泥炒出橘紅色油；加水 400ml 煮滾，放入豆腐丁；加鹽和毛豆，小火煮 5 分鐘；勾芡後淋入蛋液，輕推成蛋花|用蛋和紅蘿蔔做出蟹黃的顏色|
soup-radish|香菇蘿蔔湯|湯品|TB|3000|radish:900 drymushroom:40 ginger:15 celery:20 salt:15 pepper:1||蘿蔔去皮切塊，香菇泡軟；香菇和薑片放入 2.5 公升水煮滾；放入蘿蔔，小火煮 35 分鐘；加鹽和胡椒；上桌前撒芹菜末|香菇水過濾後一起入湯|
soup-sishen|素四神湯|湯品|TB|3000|lotusseed:120 gordon:100 yam:300 poria:30 barley:150 kingoyster:200 salt:12||薏仁和芡實泡水 3 小時，蓮子洗淨；薏仁、芡實、茯苓加 3 公升水煮 40 分鐘；加入蓮子和杏鮑菇，再煮 20 分鐘；放入山藥煮 10 分鐘；加鹽調味|孕婦或長期服藥者食用前請先詢問醫師|https://health.udn.com/health/story/120704/4460843
soup-hotsour|素酸辣湯|湯品|TB|3000|tofu:300 bamboo:200 woodear:150 carrot:120 enoki:150 egg:110 vinegar:80 soysauce:30 starch:60 pepper:6 salt:10||所有材料切成細絲；2.3 公升水煮滾，放入筍絲、紅蘿蔔、木耳和金針菇；煮 10 分鐘後加豆腐和調味；勾芡，再淋入蛋液成蛋花；關火後加醋和胡椒|醋最後加，酸味才會明顯|
soup-pumpkin|南瓜濃湯|湯品|TB|2800|pumpkin:1300 potato:250 milk:500 oil:30 salt:12||南瓜和馬鈴薯去皮切塊蒸熟；加 1 公升水打成泥；倒回鍋中小火加熱，用油增添滑順感；加入鮮奶攪勻；加鹽，微滾即關火|改用無糖豆漿就不含奶|
soup-tomatoegg|番茄豆腐蛋花湯|湯品|TB|3000|tomato:600 softtofu:400 egg:165 ginger:10 oil:20 salt:14 coriander:10||番茄切塊，用油炒軟；加 2 公升水和薑片煮 10 分鐘；放入豆腐煮滾；淋入蛋液，靜置數秒再攪動；加鹽和香菜||
soup-lotus|蓮藕花生湯|湯品|TB|3000|lotusroot:800 peanut:200 reddate:40 ginger:10 salt:12||花生泡水 6 小時；花生加 3 公升水，小火煮 1 小時；加入蓮藕片、紅棗和薑；再煮 50 分鐘；加鹽調味|含花生，請留意過敏|
soup-wintermelon|冬瓜薏仁湯|湯品|TB|3000|wintermelon:1200 barley:150 ginger:20 shiitake:100 salt:14||薏仁泡水 3 小時後先煮 40 分鐘；冬瓜去皮切塊；放入冬瓜、香菇和薑片；小火煮 20 分鐘到冬瓜透明；加鹽|孕婦食用薏仁前請先詢問醫師|
soup-corn|玉米海帶湯|湯品|TB|3000|corn:700 kelp:40 carrot:200 ginger:15 salt:13||海帶泡軟切段打結；玉米切段，紅蘿蔔切塊；全部放入 2.5 公升水煮滾；小火煮 35 分鐘；加鹽調味||
soup-bamboo|竹筍香菇湯|湯品|TB|3000|bamboo:800 drymushroom:40 beanskin:150 ginger:10 salt:13||竹筍去殼切片；冷水下筍片，煮滾後轉小火煮 25 分鐘；放入香菇和薑片，煮 15 分鐘；加入切條的豆包；加鹽調味|竹筍從冷水開始煮，較不苦|
soup-shuxiang|書香湯|湯品|TB|3000||||用料待廚房補上。補好之後，書香麵的用量和成本會一起更新|
main-shuxiang|書香麵|主食|TB|3500|noodle:1000|soup-shuxiang:1|麵條煮熟後瀝乾，分裝成 10 碗；書香湯煮滾；沖入碗中，放上配料|湯底連結書香湯，配料待廚房補上|
main-cabbagerice|高麗菜飯|主食|TB|2200|rice:800 cabbage:600 carrot:120 drymushroom:30 beanskin:100 oil:50 soysauce:40 salt:6 pepper:2||米洗淨瀝乾，香菇泡軟切絲；炒香香菇，加入豆包和紅蘿蔔；放入高麗菜炒軟並調味；加入生米拌勻，加水 750ml；用電鍋或飯鍋煮熟，燜 15 分鐘後翻鬆|高麗菜會出水，水量比平常煮飯少一點|
main-stickyrice|素油飯|主食|TB|2000|stickyrice:900 drymushroom:50 driedtofu:200 peanut:100 ginger:20 sesameoil:60 soysauce:60 pepper:2 fivespice:1||糯米泡水 3 小時後瀝乾，蒸 25 分鐘；麻油小火煸香薑末和香菇；加入豆干丁炒到微焦；加醬油、香料和香菇水煮滾；拌入糯米飯和熟花生，回蒸 10 分鐘|含花生，請留意過敏|
main-ricenoodle|素炒米粉|主食|TB|1900|ricenoodle:600 cabbage:400 carrot:150 drymushroom:40 woodear:80 celery:60 oil:70 soysauce:60 pepper:2 salt:5||米粉泡軟後瀝乾剪短；炒香香菇，加入所有蔬菜絲；加醬油和 700ml 水煮滾；放入米粉，中火拌炒到吸乾湯汁；拌入芹菜和胡椒|自助式要稍微濕潤，保溫時才不會乾|
main-taronoodle|芋頭米粉湯|主食|TB|3500|ricenoodle:500 taro:700 drymushroom:40 egg:110 celery:40 oil:120 salt:14 pepper:3|base-stock:0.8|芋頭切塊，炸到表面金黃；蛋液過篩入油鍋炸成蛋酥；炒香香菇，加入素高湯和芋頭煮 15 分鐘；放入泡軟的米粉煮 5 分鐘；加鹽、胡椒、芹菜和蛋酥|米粉不要太早下鍋，會吸乾湯汁。市售素油蔥需查成分，這裡不使用|https://health.tvbs.com.tw/life/364852
main-dandan|素擔擔麵|主食|TB|2600|noodle:1000 sprout:300 bokchoy:300 coriander:15 soysauce:40 sesameoil:20|base-sauce:1|碗底放醬油和香油；麵條煮熟瀝乾；燙熟豆芽菜和青菜；全部盛入碗中；淋上香菇素燥，撒香菜|參考食譜使用油麵和小白菜|https://tcmc.tzuchi.com.tw/images/NEW/35/n54.pdf
main-zhajiang|素炸醬麵|主食|TB|2500|noodle:1000 driedtofu:400 drymushroom:30 edamame:100 cucumber:200 carrot:100 beanpaste:120 soysauce:20 sugar:20 oil:60||豆干和香菇切小丁；香菇炒香後加入豆干煸到微黃；加甜麵醬、醬油和糖炒香；加 300ml 水和毛豆，小火煮 10 分鐘；淋在煮好的麵上，放小黃瓜絲和紅蘿蔔絲|市售甜麵醬需確認不含蒜|
main-pineapplerice|松子鳳梨炒飯|主食|TB|1900|rice:700 pineapple:300 egg:165 bellpepper:120 edamame:80 pinenut:40 oil:60 salt:9||米飯先煮好放涼；松子小火乾烘到微黃；炒散蛋液後加入米飯炒鬆；加入彩椒、毛豆和鹽；最後拌入鳳梨和松子|鳳梨最後放，飯才不會濕|
main-congee|地瓜粥|主食|TB|3500|rice:450 sweetpotato:700||米洗淨，地瓜切塊；米加 3 公升水煮滾；轉小火煮 15 分鐘，不時攪動；放入地瓜再煮 20 分鐘；關火燜 10 分鐘||
cold-cucumber|涼拌小黃瓜|涼菜|TB|850|cucumber:900 chili:10 ginger:10 vinegar:40 sugar:30 sesameoil:15 salt:12||小黃瓜拍裂切段；用鹽抓醃 15 分鐘後倒掉水分；加入薑末、辣椒、醋、糖和香油；拌勻後冷藏 1 小時|生食類請用冷開水清洗並全程冷藏|
cold-woodear|涼拌木耳|涼菜|TB|700|woodear:650 ginger:20 chili:10 coriander:15 vinegar:35 soysauce:35 sugar:15 sesameoil:15||木耳去蒂，撕成小片；滾水煮 3 分鐘；用冰開水冰鎮後瀝乾；加入薑絲和調味料拌勻；冷藏入味，上桌前撒香菜||
cold-spinach|胡麻菠菜|涼菜|TB|700|spinach:1000 sesame:50 soysauce:30 sugar:15 sesameoil:10||菠菜整株汆燙 40 秒；冰鎮後擠乾水分，切段；白芝麻烘香後磨碎；加醬油、糖、香油和少許冷開水調成醬；淋在菠菜上||
cold-radish|醃蘿蔔|涼菜|TB|900|radish:1100 carrot:100 plum:20 vinegar:60 sugar:70 salt:20||蘿蔔去皮切薄片；加鹽抓醃 30 分鐘；擠乾水分，用冷開水沖過；加入醋、糖和話梅；冷藏一晚|要提前一天做|
cold-tofushred|涼拌干絲|涼菜|TB|900|tofushred:600 celery:150 carrot:120 chili:10 soysauce:25 sesameoil:25 salt:5||干絲切段，汆燙 2 分鐘後瀝乾；芹菜和紅蘿蔔絲快速汆燙；全部放涼；加入調味料拌勻；冷藏 30 分鐘|干絲不耐放，當天做當天用完|
cold-bamboo|涼筍|涼菜|T|700|bamboo:900 sesame:10 soysauce:30||竹筍帶殼冷水下鍋，水要淹過；煮滾後小火煮 40 分鐘；泡在原湯中放涼後冷藏；去殼切塊；附上醬油和芝麻沾食|市售美乃滋含蛋，使用時需另外標示|
cold-lotus|涼拌蓮藕|涼菜|TB|750|lotusroot:750 ginger:10 chili:10 vinegar:50 sugar:40 sesameoil:10 salt:6||蓮藕去皮切薄片，泡醋水；滾水汆燙 2 分鐘；冰鎮瀝乾；加入醋、糖、鹽、薑絲和辣椒；冷藏 2 小時入味||
cold-tomato|梅漬小番茄|涼菜|TB|900|cherrytomato:900 plum:30 sugar:60||小番茄底部輕劃十字；汆燙 10 秒後冰鎮去皮；話梅加糖和 500ml 水煮 5 分鐘，放涼；放入小番茄浸泡；冷藏一晚|要提前一天做|
sweet-redbean|紅豆湯|甜品|TB|2500|redbean:400 sugar:220||紅豆洗淨泡水 4 小時；加 2.5 公升水煮滾後轉小火；煮約 1 小時到熟軟；關火燜 30 分鐘；加糖攪到融化|糖要等紅豆煮軟才加|
sweet-mungbean|綠豆湯|甜品|TB|2500|mungbean:400 sugar:200||綠豆洗淨，泡水 1 小時；加 2.3 公升水煮滾；小火煮 25 分鐘；關火燜 20 分鐘；加糖拌勻，可冰鎮|夏天放涼後要盡快冷藏|
sweet-snowfungus|銀耳蓮子湯|甜品|TB|2500|snowfungus:40 lotusseed:150 reddate:40 goji:15 sugar:150||白木耳泡發去蒂，撕碎；加 2.5 公升水小火煮 1 小時到出膠；加入蓮子和紅棗，再煮 30 分鐘；加糖；最後放枸杞||
sweet-tarosago|芋頭西米露|甜品|TB|2300|taro:600 sago:150 coconutmilk:400 sugar:150||芋頭切小丁蒸熟，一半壓成泥；西谷米放入滾水煮 12 分鐘，燜到透明後過冷水；1.2 公升水加糖煮滾，拌入芋泥；加入椰奶，微滾即關火；放入芋頭丁和西谷米|西谷米會繼續吸水，上桌前再混合|
sweet-gingerpotato|地瓜薑湯|甜品|TB|2400|sweetpotato:800 ginger:80 sugar:150||地瓜切塊，薑拍裂；薑加 2 公升水煮 20 分鐘；放入地瓜煮 15 分鐘；加糖煮到融化||
sweet-peanut|花生湯|甜品|TB|2500|peanut:450 sugar:180||花生去膜後泡水一晚；加 2.5 公升水煮滾；小火燉 2 小時，或用壓力鍋煮 40 分鐘；花生軟綿後加糖；再煮 5 分鐘|含花生，請留意過敏|
sweet-pudding|鮮奶雞蛋布丁|甜品|TB|1200|egg:330 milk:800 sugar:110||鮮奶加糖加熱到融化，不要煮滾；蛋打散，慢慢倒入鮮奶攪勻；過篩兩次後倒入 10 個小杯；小火蒸 15 分鐘，鍋蓋留縫；放涼後冷藏|火太大會產生孔洞|
sweet-fruit|當季水果盤|甜品|TB|1200|orange:500 guava:500 cherrytomato:200||水果清洗乾淨；柳橙切片，芭樂去籽切塊；依顏色擺盤；冷藏到上桌前取出|依產季替換水果，切水果請用專用刀具和砧板|
`;
const SETS = { cats: ['炸物','時蔬','手路菜','湯品','甜品','主食','涼菜','高湯醬料'],
  ingCats: ['葉菜','根莖','花果','豆菜','菇蕈','辛香料','豆製品','蛋奶','乾貨','米麵粉類','水果','調味料'] };
function months(s) { const [a, b] = s.split('-').map(Number), r = []; let m = a;
  for (;;) { r.push(m); if (m === b) break; m = m % 12 + 1; } return r.sort((x, y) => x - y); }
function pairs(s) { return s.trim() ? s.trim().split(/\s+/).map(p => { const k = p.lastIndexOf(':');
  return [p.slice(0, k), Number(p.slice(k + 1))]; }).filter(p => p[1] > 0) : []; }
function build() {
  const ings = {}, prices = {}, dishes = {};
  ING.trim().split('\n').forEach(l => { const f = l.split('|');
    ings[f[0]] = { id: f[0], n: f[1], a: f[2] ? f[2].split(',') : [], c: f[3], m: months(f[4]), y: +f[5], t: f[7] || '' };
    prices[f[0]] = { p: +f[6], src: 'est', d: '' }; });
  DISH.trim().split('\n').forEach(l => { const f = l.split('|');
    dishes[f[0]] = { id: f[0], n: f[1], c: f[2], mode: f[3], w: +f[4], ing: pairs(f[5]), sub: pairs(f[6]),
      steps: f[7] ? f[7].split('；') : [], note: f[8] || '', url: f[9] || '', st: 'draft' }; });
  return { ings, prices, dishes };
}
g.VMSeed = Object.assign({ build }, SETS);
})(typeof window === 'undefined' ? globalThis : window);
