/**
 * Every sea port of the world (UN/LOCODE, the UN's list of trade and transport
 * locations: the places with a port function) and every airport with scheduled flights
 * and an IATA code (OurAirports, public domain). The seed adds them where the list has
 * no row of that name or code yet: what the users added or renamed stays as it is.
 * One per line: country|code|name.
 */

/* eslint-disable max-lines */
export const LOCODE_SEA_PORTS = `AE|AEAAN|Al Ain
AE|AEABU|Abu al Bukhoosh
AE|AEAJM|Ajman
AE|AEAJP|Al Jeer Port
AE|AEALF|Al Faya
AE|AEAMF|Musaffah
AE|AEAMU|Abu Musa
AE|AEARP|Ahmed Bin Rashid Port
AE|AEAUH|Abu Dhabi
AE|AECAD|Abu Dhabi Industrial City (ICAD)
AE|AEDAS|Das Island
AE|AEDBP|Dibba
AE|AEDUJ|The Palm Jumeirah
AE|AEDXB|Dubai
AE|AEEND|Esnnad
AE|AEFAT|Fateh Terminal
AE|AEFJR|Al Fujayrah
AE|AEFRP|Free Port
AE|AEGTT|Al Ghuwaifat
AE|AEHAB|Habshan
AE|AEHSN|Hassyan
AE|AEHTL|Hulaylah Terminal
AE|AEHYR|Al Hiyar
AE|AEHZP|Hamriya Free Zone Port
AE|AEJAZ|Al Jazeera Port
AE|AEJEA|Jebel Ali
AE|AEJED|Jebel Dhanna
AE|AEKHL|Mina Khalifa/Abu Dhabi
AE|AEKLB|Kalba
AE|AEKLF|Khor al Fakkan
AE|AEMBS|Mubarras Island
AE|AEMKH|Mina Khalid
AE|AEMRP|Mina Rashid Port
AE|AEMSA|Mina Saqr
AE|AEMUB|Mubarek Terminal
AE|AEMZD|Mina Zayed/Abu Dhabi
AE|AEPRA|Port Rashid
AE|AEQIW|Umm al Quwain
AE|AEQWE|Jebel Ali Free Zone
AE|AERFA|Mirfa
AE|AERKP|Rak Khor Port
AE|AERKT|Ras al Khaimah
AE|AERMC|Rak Maritime City
AE|AERUW|Ar Ruways
AE|AERWP|Ruwais Port
AE|AESHJ|Sharjah
AE|AESID|Sadiyat Island
AE|AESIL|Al Sila
AE|AEULR|Umm Al Nar
AE|AEYAS|Yas Island
AE|AEZUR|Zirku Island
AF|AFDHD|Dehdadi
AF|AFQLT|Qalat
AF|AFRKH|Torkham
AG|AGANU|Antigua
AG|AGBBQ|Barbuda
AG|AGFAM|Falmouth, AG
AG|AGPHM|Parham
AG|AGSJO|Saint John's
AI|AIBLP|Blowing Point
AI|AIFOR|The Forest
AI|AIMBB|Meads Bay Beach
AI|AIRBY|Road Bay
AI|AIROA|The Road
AI|AISOM|Sombrero
AI|AIWLL|Wall Blake
AL|ALBUT|Butrint
AL|ALDRZ|Durres
AL|ALHMR|Himare
AL|ALROM|Romano Port
AL|ALSAR|Sarande
AL|ALSHG|Shengjin
AL|ALVOA|Vlore
AM|AMJER|Jermuk
AO|AOAZZ|Ambriz
AO|AOBAB|Baba
AO|AOBDD|Barra do Dande
AO|AOBDT|Baia dos Tigres
AO|AOBUG|Benguela
AO|AOCAB|Cabinda
AO|AOCPO|Capulo
AO|AOCUI|Cuio
AO|AODAL|Dalia
AO|AODGR|Dombe Grande
AO|AOETN|Essungo Terminal
AO|AOFBY|Farta Bay
AO|AOFLT|Futila Terminal
AO|AOGIM|Gimboa
AO|AOGIR|Girassol Terminal
AO|AOGPO|Greater Plutonio
AO|AOKTI|Kiame Terminal
AO|AOLAD|Luanda
AO|AOLBT|Lombo Terminal
AO|AOLIE|Lieura
AO|AOLOB|Lobito
AO|AOLUC|Lucira
AO|AOMSZ|Namibe
AO|AONDD|Sumbe
AO|AONQI|Noqui
AO|AONTO|N'Zeto
AO|AOPAT|Palanca Terminal
AO|AOPBN|Porto Amboim
AO|AOPLE|Tombua
AO|AOPSA|Porto Saco (Portosalazar)
AO|AORSN|River Sao Nicolau
AO|AOSOQ|Soyo-Quinfuquena Terminal
AO|AOSTL|Sazaire Terminal
AO|AOSZA|Soyo
AO|AOTAK|Takula Terminal
AQ|AQABA|Aboa
AQ|AQAPT|Arturo Prat
AQ|AQARC|Arctowski
AQ|AQART|Artigas
AQ|AQBHN|Bellingshausen
AQ|AQCAS|Casey Station
AQ|AQCFZ|Comandante Ferraz
AQ|AQDAV|Davis Station
AQ|AQDDU|Dumont d'Urville Station
AQ|AQESC|Escudero
AQ|AQESP|Esperanza
AQ|AQGWL|Great Wall
AQ|AQHLY|Halley
AQ|AQJBS|Jang Bogo Station
AQ|AQJCP|Juan Carlos Primero
AQ|AQJUB|Jubany
AQ|AQKHN|Kohnen
AQ|AQKSG|King Sejong
AQ|AQLAW|Law Base
AQ|AQMAW|Mawson Station
AQ|AQMCM|McMurdo
AQ|AQMIR|Mirny
AQ|AQMRB|Marambio
AQ|AQMZU|Mario Zucchelli
AQ|AQOHG|General Bernardo O'higgins
AQ|AQORC|Orcadas
AQ|AQPFS|Port Foster
AQ|AQPLM|Palmer
AQ|AQPRO|Progress
AQ|AQROT|Rothera
AQ|AQSGN|Signy
AQ|AQSMT|San Martin, AQ
AQ|AQSYW|Syowa
AQ|AQVKY|Vernadsky
AQ|AQWSA|Wasa
AQ|AQZGN|Zhongshan, AQ
AR|ARACF|Arrecifes
AR|ARASO|Arroyo Seco
AR|ARBHI|Bahia Blanca
AR|ARBQS|Barranqueras
AR|ARBUE|Buenos Aires
AR|ARBUI|Ingeniero Buitrago
AR|ARBVC|Bella Vista
AR|ARCBS|Chimbas
AR|ARCDL|Candelaria
AR|ARCHL|Choele Choel
AR|ARCHO|Chilecito
AR|ARCLC|Caleta Cordoba
AR|ARCMP|Campana
AR|ARCNQ|Corrientes
AR|ARCOL|Colon, AR
AR|ARCOU|Concepcion del Uruguay
AR|ARCRD|Comodoro Rivadavia
AR|ARCRY|Colonia Caroya
AR|ARCSA|Cabo San Antonio
AR|ARCUA|Cuatreros/Bahia Blanca
AR|ARCVI|Caleta Olivia
AR|ARDGU|Del Guazu
AR|ARDME|Diamante, AR
AR|ARDSU|Dock Sur
AR|ARFMA|Formosa
AR|ARGEO|Agrelo
AR|ARGHU|Gualeguaychu
AR|ARIBY|Ibicuy
AR|ARINW|Ingeniero White/Bahia Blanca
AR|ARIQO|Coquimbito
AR|ARJLS|Jose Leon Suarez
AR|ARLAV|Lavalle
AR|ARLCU|Lujan de Cuyo
AR|ARLPG|La Plata
AR|ARLPM|La Paz, AR
AR|ARLPS|Las Palmas
AR|ARLUJ|Lujan
AR|ARLZG|Luzuriaga
AR|ARMDQ|Mar del Plata
AR|ARNEC|Necochea
AR|ARNOS|Molinos
AR|AROVI|Olavarria
AR|AROYA|Goya
AR|AROYO|Tres Arroyos
AR|ARPAL|Puerto Alumbrera
AR|ARPBG|Puerto Belgrano/Bahia Blanca
AR|ARPCO|Punta Colorada
AR|ARPCY|Pilcomayo
AR|ARPEL|Puerto Eldorado
AR|ARPGV|Puerto Galvan/Bahia Blanca
AR|ARPLA|Puerto Lavalle
AR|ARPLO|Punta Loyola
AR|ARPME|Punta Medanos
AR|ARPMY|Puerto Madryn
AR|ARPNL|Puerto Nacional/Bahia Blanca
AR|ARPP9|Pablo Podesta
AR|ARPQU|Punta Quilla
AR|ARPRA|Parana
AR|ARPRS|Puerto Rosales/Bahia Blanca
AR|ARPSS|Posadas
AR|ARPUB|Puerto Borghi
AR|ARPUD|Puerto Deseado
AR|ARPWA|Puerto Wanda
AR|ARQBR|Quebracho/San Lorenzo
AR|ARQQN|Quequen
AR|ARRAM|Ramallo
AR|ARRFO|Rosario de la Frontera
AR|ARRGA|Rio Grande, AR
AR|ARRGL|Rio Gallegos
AR|ARRIC|Rio Cullen
AR|ARRIV|Rivadavia
AR|ARROC|Puerto Ingeniero M. Rocca
AR|ARROS|Rosario
AR|ARRSF|Resinfor
AR|ARRWO|Rawson
AR|ARRZA|Santa Cruz, AR
AR|ARSAE|San Antonio Este
AR|ARSAL|Salto, AR
AR|ARSAN|Santa Ana, AR
AR|ARSCA|San Carlos, AR
AR|ARSFE|San Fernando, AR
AR|ARSFN|Santa Fe
AR|ARSIG|San Ignacio
AR|ARSLO|San Lorenzo, AR
AR|ARSMA|San Martin, AR
AR|ARSMR|San Martin, AR SMR
AR|ARSNS|San Nicolas de los Arroyos
AR|ARSPD|San Pedro, AR
AR|ARSSJ|San Salvador de Jujuy
AR|ARSSN|San Sebastian, AR
AR|ARSTA|Santa Rosa
AR|ARTIM|Timbues
AR|ARTUC|Tucuman
AR|ARTUN|Tunuyan
AR|ARULA|San Julian
AR|ARURD|Urdurrain
AR|ARUSH|Ushuaia
AR|ARVCN|Villa Constitucion
AR|ARVHE|Villa Hernandarias
AR|ARVLO|Vicente Lopez
AR|ARVMD|Villa Mercedes
AR|ARVTT|Villa del Totoral
AR|ARXPD|San Pedro, AR XPD
AR|ARZAE|Zarate
AS|ASPPG|Pago Pago
AT|AT7PZ|Prinzersdorf
AT|ATATK|Paternion
AT|ATATN|Asten
AT|ATAWH|Altenworth
AT|ATBFS|Bischofshofen
AT|ATBNN|Hobersbrunn
AT|ATBOE|Bohlerwenk
AT|ATBRI|Engabrunn
AT|ATBRZ|Bregenz
AT|ATDFC|Engerwitzdorf
AT|ATDKZ|Deutschkreutz
AT|ATDOF|Hadersdorf
AT|ATDRA|Drasenhofen
AT|ATDRO|Dross
AT|ATDUE|Durnstein
AT|ATDWA|Deutsch Wagram
AT|ATEBR|Ebreichsdorf
AT|ATEIN|Hoflein
AT|ATEPD|Erpersdorf
AT|ATERL|Erl
AT|ATERM|Vordernberg
AT|ATERO|Engelmannsbrunn
AT|ATERR|Dobermannsdorf
AT|ATETZ|Rietz
AT|ATEWD|Eibiswald
AT|ATFBZ|Sankt Stefan ob Stainz
AT|ATFG7|Achau
AT|ATFHR|Fehring
AT|ATFNA|Freudenau
AT|ATFPS|Fulpmes
AT|ATFSU|Faistenau
AT|ATGA6|Gamlitz
AT|ATGDN|Gmunden
AT|ATGFS|Greifenstein
AT|ATGGU|Oggau
AT|ATGHH|Haugsdorf
AT|ATGHJ|Krustetten
AT|ATGRN|Grein
AT|ATGSN|Gutenstein
AT|ATHKM|Hadersdorf-Kammern
AT|ATIEG|Limberg
AT|ATITN|Hausleiten
AT|ATJDD|Judendorf
AT|ATJPS|Japons
AT|ATKAM|Kammern im Liesingtal
AT|ATKFD|Knittelfeld
AT|ATKMB|Krummnussbaum
AT|ATKTT|Kematen in Tirol
AT|ATLKN|Falkenstein
AT|ATLTS|Leutschach
AT|ATLTX|Hainfeld
AT|ATLUA|Lembach
AT|ATLZD|Langenzersdorf
AT|ATMAB|Marbach an der Donau
AT|ATMAN|Manning, AT
AT|ATMBS|Morbisch am See
AT|ATMKA|Markt Allhau
AT|ATMKC|Mitterkirchen
AT|ATNAD|Neuhofen an der Ybbs
AT|ATND2|Nickelsdorf
AT|ATNFN|Neufelden
AT|ATNGG|Neudegg
AT|ATNNN|Donnerskirchen
AT|ATNT9|Muthmannsdorf
AT|ATNUZ|Nuziders
AT|ATOBU|Oberneukirchen
AT|ATOSH|Ottensheim
AT|ATPAS|Podersdorf am See
AT|ATPBU|Persenbeug
AT|ATPET|Petzenkirchen
AT|ATRAD|Radstadt
AT|ATREG|Regau
AT|ATRHN|Ranshofen
AT|ATRHR|Rohrau
AT|ATRRF|Ruhrsdorf
AT|ATRTV|Gallbrunn
AT|ATSAG|Schutzen am Gebirge
AT|ATSAK|Sankt Aegidi
AT|ATSFT|Senftenberg
AT|ATSGS|Sankt Georgen bei Salzburg
AT|ATSK3|Sankt Margrethen
AT|ATSMK|Schonau im Muhlkreis
AT|ATSMR|Sankt Margarethen an der Raab
AT|ATSPG|Spannberg
AT|ATSPZ|Spitz
AT|ATSSS|Steinberg
AT|ATST6|Straden
AT|ATSTD|Steeg
AT|ATSUH|Sankt Ulrich
AT|ATSUS|Steinhaus
AT|ATSVM|Sankt Veit im Muhlkreis
AT|ATSWH|Gross-Schweinbarth
AT|ATSXA|Bernhardsthal
AT|ATTAM|Tamsweg
AT|ATTEN|Hausmannstatten
AT|ATTFS|Terfens
AT|ATTHS|Theiss
AT|ATTKP|Taufkirchen an der Pram
AT|ATTMR|Traismauer
AT|ATTTL|Schrattenthal
AT|ATVEL|Velden
AT|ATWDF|Weitendorf
AT|ATWEU|Weinburg
AT|ATWSE|Wallsee
AT|ATWUL|Wulkaprodersdorf
AT|ATXAE|Oehling
AT|ATXXX|RIS Inland waterways, AT
AT|ATZIN|Inzersdorf an der Traisen
AT|ATZLF|Jetzelsdorf
AT|ATZNG|Zobing
AT|ATZRF|Ketzelsdorf
AU|AU5CI|Selby, AU
AU|AUABP|Abbot Point
AU|AUADL|Adelaide
AU|AUAGS|Augusta, AU
AU|AUALD|Aldgate
AU|AUALH|Albany, AU
AU|AUALI|Australind
AU|AUALP|Abell Point
AU|AUAMR|Amrun
AU|AUANN|Annandale
AU|AUAPP|Applecross, AU
AU|AUARD|Ardrossan, AU
AU|AUASB|Ashburton
AU|AUASH|Ashton
AU|AUATT|Attadale
AU|AUBAA|Balhannah
AU|AUBAE|Baerami
AU|AUBAH|Ballast Head
AU|AUBAL|Balnarring
AU|AUBAR|Barry Beach
AU|AUBBG|Bing Bong
AU|AUBBL|Beelbangera
AU|AUBBY|Bremer Bay
AU|AUBCH|Beachport
AU|AUBDB|Bundaberg
AU|AUBDY|Bomaderry
AU|AUBE9|Belrose
AU|AUBEL|Bell Bay
AU|AUBFD|Beresfield
AU|AUBIC|Bicheno
AU|AUBKE|Berkeley Vale
AU|AUBLP|Black Point
AU|AUBME|Broome
AU|AUBMW|Broadmeadows
AU|AUBNE|Brisbane
AU|AUBNK|Ballina, AU
AU|AUBNN|Bannockburn
AU|AUBNY|Blayney
AU|AUBOB|Bobin
AU|AUBOD|Boondall
AU|AUBOL|Bridgewater-on-Loddon
AU|AUBOO|Booby Island
AU|AUBOT|Boort
AU|AUBOU|Boundary Bend
AU|AUBOV|Blacktip Terminal
AU|AUBOY|Boyer
AU|AUBPO|Bridport, AU
AU|AUBRR|Berrys Creek
AU|AUBRT|Bathurst Island
AU|AUBSA|Brighton-Le-Sands
AU|AUBTB|Botany Bay
AU|AUBUC|Burketown
AU|AUBUL|Bulli
AU|AUBUS|Busselton
AU|AUBUV|Buffalo Venture, AU
AU|AUBUY|Bunbury
AU|AUBVD|Belvidere
AU|AUBWB|Barrow Island
AU|AUBWI|Bulwer
AU|AUBWT|Burnie
AU|AUBYP|Beauty Point
AU|AUBYY|Bushy Park
AU|AUC8R|Cromer, AU
AU|AUCAL|Caloundra Head
AU|AUCAP|Capalaba
AU|AUCAR|Carina Heights
AU|AUCBA|Corio Bay
AU|AUCBO|Carboor
AU|AUCBR|Canberra
AU|AUCCU|Cape Cuvier
AU|AUCDN|Clarendon, AU
AU|AUCFS|Coffs Harbour
AU|AUCHA|Chatswood
AU|AUCHB|Catherine Hill Bay
AU|AUCHE|Chermside
AU|AUCHV|Challis Venture (oil terminal)
AU|AUCLF|Carlingford, AU
AU|AUCLL|Collan Islands
AU|AUCLM|Claremont, AU
AU|AUCLN|Cape Leeuwin
AU|AUCLR|Clarence River
AU|AUCLT|Cape Lambert
AU|AUCMB|Cambridge, AU
AU|AUCMO|Como
AU|AUCMP|Camperdown
AU|AUCN6|Chinderah
AU|AUCNS|Cairns
AU|AUCNW|Coonawarra
AU|AUCOO|Coomera
AU|AUCOP|Cossack Pioneer (oil terminal)
AU|AUCOU|Coolum
AU|AUCOW|Cowaramup
AU|AUCPN|Cape Preston
AU|AUCPR|Coorparoo
AU|AUCQP|Cape Flattery
AU|AUCRF|Crafers
AU|AUCRL|Coral Bay
AU|AUCRS|Coral Sea
AU|AUCRU|Cronulla
AU|AUCRV|Coromandel Valley
AU|AUCST|Coldstream
AU|AUCTE|Cottesloe
AU|AUCTH|Thevenard Island
AU|AUCTI|Cockatoo Island
AU|AUCTN|Cooktown
AU|AUCTT|Cottles Bridge
AU|AUCUN|Caufield North
AU|AUCVL|Clovelly, AU
AU|AUCVN|Cleveland, AU
AU|AUCVQ|Carnarvon
AU|AUCVS|Caversham
AU|AUDA5|Twowells
AU|AUDAA|Darra
AU|AUDAL|Dalton
AU|AUDAM|Dampier
AU|AUDAR|Dardanup
AU|AUDFE|Longwood
AU|AUDGA|Tea Gardens
AU|AUDHI|Dhipirrinjura
AU|AUDIA|Diamond Creek
AU|AUDIL|Cowandilla
AU|AUDIT|Dalrymple Islet
AU|AUDLP|Arndell Park
AU|AUDON|Cape Don
AU|AUDPO|Devonport, AU
AU|AUDRB|Derby, AU
AU|AUDRW|Darwin
AU|AUDRY|Drysdale
AU|AUDSW|Padstow, AU
AU|AUEDB|Edithburgh
AU|AUEDE|Eden Valley, AU
AU|AUELB|Elizabeth Bay
AU|AUELE|Electrona
AU|AUELT|Eltham
AU|AUEPR|Esperance
AU|AUEVL|Evans Landing
AU|AUEXM|Exmouth Gulf
AU|AUFIN|Findon
AU|AUFIS|Fisherman Islands
AU|AUFLD|Frankland
AU|AUFLN|Flynn
AU|AUFRE|Fremantle
AU|AUFRY|Port Fairy
AU|AUFWT|Freshwater, AU
AU|AUGBT|Garbutt
AU|AUGEE|George Town
AU|AUGEM|Gembrook
AU|AUGET|Geraldton
AU|AUGEX|Geelong
AU|AUGLL|Glebe Island
AU|AUGLT|Gladstone
AU|AUGOA|Goolwa
AU|AUGOH|Gove Harbour
AU|AUGOI|Goods Is
AU|AUGOR|Gordon
AU|AUGOV|Gove
AU|AUGRB|Gravelly Beach
AU|AUGRH|Greenhead
AU|AUGRK|Greenock, AU
AU|AUGRU|Gruyere
AU|AUGRV|Griffin Venture (oil terminal)
AU|AUGTE|Groote Eylandt
AU|AUGTW|Great Western
AU|AUGTY|Kingsford, AU
AU|AUGUM|Gumeracha
AU|AUGUR|The Gurdies
AU|AUHAH|Hahndorf
AU|AUHAM|Hampton
AU|AUHAS|Hastings, AU
AU|AUHBA|Hobart
AU|AUHBE|Heatherbrae
AU|AUHDD|Hoddles Creek
AU|AUHFR|Henderson, AU
AU|AUHNK|Hinchinbrook Island
AU|AUHOT|Hope Tun
AU|AUHPP|Happy Valley
AU|AUHPT|Hay Point
AU|AUHTH|Heathcote
AU|AUHTT|Halletts Cove
AU|AUHWD|Hanwood
AU|AUHYI|Hardy Island
AU|AUIGF|Ingle Farm
AU|AUIPS|Ipswich, AU
AU|AUIRY|Irymple
AU|AUJML|Laurieton
AU|AUJOV|Jabiru Venture (oil terminal)
AU|AUKAN|Kangarilla
AU|AUKAY|Kayena
AU|AUKEI|Keith
AU|AUKGC|Kingscote
AU|AUKIB|King Bay
AU|AUKIT|Kingston, AU
AU|AUKJH|Welland, AU
AU|AUKLL|Maryknoll
AU|AUKLP|Klein Point
AU|AUKNG|Kensington Gardens
AU|AUKOI|Koolan Island
AU|AUKRB|Karumba
AU|AUKTR|Katherine
AU|AUKUR|Kurnell
AU|AUKWI|Kwinana
AU|AULAB|Lady Barron
AU|AULAN|Langarra
AU|AULDH|Lord Howe Is
AU|AULEN|Lakes Entrance
AU|AULGT|Legendre Terminal, AU
AU|AULKU|Torrensville
AU|AULME|Bangholme
AU|AULMQ|Lake Macquarie
AU|AULOW|Lisarow
AU|AULST|Launceston
AU|AULUB|Lucky Bay
AU|AULUC|Lucinda
AU|AULYD|Lilydale
AU|AUMAR|Marrickville
AU|AUMBH|Maryborough
AU|AUMBY|Maribyrnong
AU|AUMDC|Mordialloc
AU|AUMEL|Melbourne
AU|AUMHW|Mount Hawthorn
AU|AUMIB|Milner Bay
AU|AUMID|Midland, AU
AU|AUMIL|Milperra
AU|AUMKY|Mackay
AU|AUMLI|Melville Island
AU|AUMLL|Mooloolaba
AU|AUMOK|Moorook
AU|AUMON|Montara Field
AU|AUMOU|Mourilyan
AU|AUMOW|Mowbray Heights
AU|AUMQI|Macquarie Island
AU|AUMRK|Macquarie Park
AU|AUMRS|Melrose
AU|AUMWA|Mulwala
AU|AUNB2|North Bridge
AU|AUNEQ|Nericon
AU|AUNGH|Nganhurra
AU|AUNHU|Nhulunbuy
AU|AUNIV|Ningaloo Vision
AU|AUNLK|New Norfolk
AU|AUNSB|Broke
AU|AUNTE|Northern Endeavour, AU
AU|AUNTL|Newcastle, AU
AU|AUOKF|Oak Flats
AU|AUONS|Onslow
AU|AUOSB|Osborne Island
AU|AUP6D|Aspendale
AU|AUPAE|Port Adelaide
AU|AUPAG|Paddington, AU
AU|AUPAL|Palmerston
AU|AUPAU|Port Arthur, AU
AU|AUPBN|Port of Brisbane
AU|AUPBT|Port Botany
AU|AUPBY|Port Bonython
AU|AUPCT|Port Curtis
AU|AUPDI|Port Denison
AU|AUPEL|Pelican Point
AU|AUPEN|Pendle Hills
AU|AUPER|Perth, AU
AU|AUPEX|Exmouth, AU
AU|AUPGI|Port Giles
AU|AUPHE|Port Hedland
AU|AUPHP|Point Henry Pier/Melbourne
AU|AUPHR|Prahran
AU|AUPHU|Port Huon
AU|AUPIC|Picton, AU
AU|AUPIS|Phillip Island
AU|AUPJK|Port Jackson
AU|AUPKL|Port Kembla
AU|AUPKY|Port Kenny
AU|AUPLA|Port Latta
AU|AUPLO|Port Lincoln
AU|AUPMK|Palm Island
AU|AUPOR|Port Melbourne
AU|AUPPI|Port Pirie
AU|AUPQQ|Port Macquarie
AU|AUPRB|Proper Bay
AU|AUPRC|Price
AU|AUPSM|Point Samson
AU|AUPST|Port Stanvac
AU|AUPSY|Port Stanley, AU
AU|AUPTD|Port Dalrymple
AU|AUPTI|Port Douglas
AU|AUPTJ|Portland, AU
AU|AUPTL|Port Alma
AU|AUPTW|Port Willunga
AU|AUPUG|Port Augusta
AU|AUPWI|Point Wilson
AU|AUPWL|Port Walcott
AU|AUPWR|Port Warrender
AU|AUPYE|Pyrenees
AU|AUPYR|Pyrmont
AU|AUPYT|Pleystowe
AU|AUQDN|Eden, AU
AU|AURAB|Rapid Bay
AU|AURAF|Raffles Bay
AU|AURBU|Roebourne
AU|AURCM|Richmond, AU
AU|AURDN|Risdon
AU|AURDS|Rhodes, AU
AU|AUREV|Revesby
AU|AURLL|Reynella
AU|AURNB|Rosslyn Bay
AU|AUROB|Robe
AU|AUROK|Rockhampton
AU|AUROZ|Rozelle
AU|AURTS|Rottnest Island
AU|AURYP|Rocky Point, AU
AU|AUSBN|South Brisbane
AU|AUSCL|Clare, AU
AU|AUSCY|Scoresby
AU|AUSGT|Sandgate
AU|AUSHB|Shark Bay
AU|AUSHC|Crux
AU|AUSKA|Skardon River
AU|AUSKV|Skua Venture (oil terminal)
AU|AUSKY|Skye
AU|AUSMR|Seventeen Mile Rocks/Brisbane
AU|AUSMT|Saladin Marine Terminal
AU|AUSOL|Shea Oak Log
AU|AUSPB|Spring Bay
AU|AUSPO|Spreyton
AU|AUSRN|Strahan
AU|AUSSH|Sellicks Hill
AU|AUSTA|Stanley
AU|AUSTG|Stag Platform
AU|AUSTR|South Trees
AU|AUSUH|Surry Hills
AU|AUSWR|South West Rocks
AU|AUSYD|Sydney, AU
AU|AUSYL|Sylvania, AU
AU|AUT3P|Port Hacking
AU|AUTHE|Thevenard
AU|AUTHS|Tweed Heads South
AU|AUTIS|Thursday Island
AU|AUTOB|Towford Bay
AU|AUTOL|Toombul
AU|AUTOR|Toronto, AU
AU|AUTRB|Trial Bay
AU|AUTRD|Tooradin
AU|AUTRI|Troughton Island
AU|AUTSV|Townsville
AU|AUTTS|Blackmans Bay
AU|AUULA|Ulladulla
AU|AUULT|Ultimo
AU|AUUMB|Umbakumba
AU|AUURN|Urangan
AU|AUUSL|Useless Loop
AU|AUVAR|Varanus Island
AU|AUVGH|Van Gogh Terminal
AU|AUVIB|Boronia
AU|AUVIC|Newtown, AU
AU|AUVIT|Wishart
AU|AUWAL|Wallaroo
AU|AUWAZ|Warwick
AU|AUWBT|Woollybutt (Oil facility)
AU|AUWEI|Weipa
AU|AUWEP|Westernport
AU|AUWHL|Welshpool, AU
AU|AUWIH|Wingham, AU
AU|AUWMB|Warrnambool
AU|AUWNB|Withnell Bay
AU|AUWNT|Wandoo Terminal
AU|AUWOO|Woolloomooloo
AU|AUWOT|Wonthaggi
AU|AUWRB|Werribee
AU|AUWSI|Whitsunday Island
AU|AUWSN|Warners Bay
AU|AUWTN|Webberton
AU|AUWTW|Waterways
AU|AUWWP|Wentworth Point
AU|AUWYA|Whyalla
AU|AUWYN|Wyndham
AU|AUYAM|Yampi
AU|AUYBA|Yamba
AU|AUYRR|Yarra Junction
AU|AUZBO|Bowen
AW|AWAUA|Aruba
AW|AWBAR|Barcadera
AW|AWBUS|Bushiribana
AW|AWDEU|Druif
AW|AWORJ|Oranjestad
AW|AWSNL|Sint Nicolaas
AX|AXMHQ|Maarianhamina (Mariehamn), AX
AX|AXMHQ|Mariehamn (Maarianhamina), AX
AZ|AZALA|Alat
AZ|AZBAK|Baku
AZ|AZKMZ|Khachmaz
AZ|AZQDG|Qaradag
AZ|AZSHI|Shirvan
AZ|AZSUQ|Sumqayit
BA|BA4CA|Cazin
BA|BABIR|Biracevac
BA|BADOJ|Domaljevac
BA|BAFOJ|Fojnica
BA|BAJBA|Jablanica
BA|BAMAG|Maglaj
BA|BANEM|Neum
BA|BASMT|Sanski Most
BA|BAVGS|Vogosca
BA|BAZNK|Zvornik
BB|BBBGI|Bridgetown
BB|BBSTM|Saint Michael
BD|BDASJ|Ashuganj
BD|BDBNP|Benapole
BD|BDBZL|Barisal
BD|BDCGP|Chattogram
BD|BDCHL|Chalna
BD|BDKHL|Khulna
BD|BDMGL|Mongla
BD|BDMUN|Munshiganj
BD|BDNAR|Narayanganj
BD|BDPAY|Payra Port
BD|BDPCR|Panchashar
BD|BDPGN|Pangaon
BE|BE7PD|Athis
BE|BE9IR|Eben-Emael
BE|BEAAB|Aalst, BE
BE|BEAAL|Aalter
BE|BEABK|Albertkanaal ports
BE|BEADK|Adinkerke
BE|BEAEJ|Arendonk
BE|BEAFN|Afsnee
BE|BEAGT|Argenteau
BE|BEAHE|Antheit
BE|BEAMY|Amay
BE|BEANB|Angleur
BE|BEAND|Andenne
BE|BEANH|Anhee
BE|BEANR|Antwerpen
BE|BEAPL|Appels
BE|BEAPS|Ampsin
BE|BEAPT|Appelterre-Eichem
BE|BEASP|Asper
BE|BEASR|Anseremme
BE|BEAST|Astene
BE|BEATH|Ath
BE|BEATO|Antoing
BE|BEAVE|Annevoie
BE|BEAVG|Anvaing
BE|BEAVL|Avelgem
BE|BEAVS|Auvelais
BE|BEBAI|Baillonville
BE|BEBAN|Ben-Ahin
BE|BEBAT|Battel
BE|BEBAZ|Bazel
BE|BEBBG|Blankenberge
BE|BEBCM|Berchem
BE|BEBCR|Bellecourt
BE|BEBDU|Baudour
BE|BEBER|Beerse
BE|BEBGK|Balgerhoek
BE|BEBGN|Briegden
BE|BEBGS|Brugge (Bruges)
BE|BEBHE|Boekhoute
BE|BEBHR|Bleharies
BE|BEBHU|Buggenhout
BE|BEBLE|Balen
BE|BEBLO|Beloeil, BE
BE|BEBLT|Blaton
BE|BEBMB|Boortmeerbeek
BE|BEBNU|Berneau
BE|BEBO2|Bougnies
BE|BEBOA|Bas-Oha
BE|BEBOC|Bocholt
BE|BEBOM|Boom
BE|BEBON|Bornem
BE|BEBOO|Boorsem
BE|BEBRE|Bree
BE|BEBRM|Beernem
BE|BEBRT|Berendrecht
BE|BEBRU|Brussel (Bruxelles)
BE|BEBRU|Bruxelles (Brussel)
BE|BEBRY|Bruyelle
BE|BEBSE|Bissegem
BE|BEBSI|Labuissiere
BE|BEBSR|Baasrode
BE|BEBSU|Bossuit
BE|BEBTX|Bertrix
BE|BEBUD|Burcht
BE|BEBVE|Bever
BE|BEBVM|Bouvignes-sur-Meuse
BE|BEBVO|Beverlo
BE|BEBWN|Warneton, BE
BE|BECBQ|Clabecq
BE|BECCS|Courcelles
BE|BECLN|Calonne
BE|BECOM|Comines
BE|BECOU|Couillet
BE|BECRA|Cheratte
BE|BECRL|Charleroi, BE
BE|BECRQ|Chercq
BE|BECTA|Chertal
BE|BECTL|Chatelineau
BE|BEDDR|Dendermonde
BE|BEDEG|Deurne
BE|BEDEL|Doel
BE|BEDEZ|Deinze
BE|BEDGN|Drongen
BE|BEDIA|Dinant
BE|BEDIK|Diksmuide
BE|BEDKN|Daknam
BE|BEDLS|Dilsen
BE|BEDNB|Denderbelle
BE|BEDPE|De Pinte
BE|BEDPK|Diepenbeek
BE|BEDPY|Dampremy
BE|BEDRW|Denderleeuw
BE|BEDSE|Dessel
BE|BEDSL|Desselgem
BE|BEDUF|Duffel
BE|BEDXN|Deux-Acren
BE|BEEAM|Ename
BE|BEEBM|Emblem
BE|BEEBZ|Eigenbilzen
BE|BEECH|Mechelen
BE|BEEEK|Eeklo
BE|BEEET|Ethe
BE|BEEFS|Escanaffles
BE|BEEHT|Eindhout
BE|BEEIN|Eine
BE|BEEKE|Ekeren
BE|BEEKS|Eksaarde
BE|BEELS|Melsen
BE|BEEMP|Estaimpuis
BE|BEENG|Engis
BE|BEEQE|Eke
BE|BEEQM|Esquelmes
BE|BEERE|Ertvelde
BE|BEESD|Eisden
BE|BEEVM|Evergem
BE|BEFCS|Farciennes
BE|BEFEY|Feluy
BE|BEFFX|Floriffoux
BE|BEFLN|Flone
BE|BEFLO|Floreffe
BE|BEFMA|Flemalle
BE|BEFNR|Franiere
BE|BEFRM|Fortem
BE|BEFVT|Fontaine-Valmont
BE|BEFWI|Flawinne
BE|BEGBB|Grobbendonk
BE|BEGBH|Genenbos
BE|BEGBU|Gentbrugge
BE|BEGDE|Godsheide
BE|BEGDN|Godinne
BE|BEGEA|Geraardsbergen
BE|BEGEL|Geel
BE|BEGGM|Grembergen
BE|BEGHI|Saint-Ghislain
BE|BEGHL|Ghlin
BE|BEGLK|Gellik
BE|BEGNE|Gent (Ghent)
BE|BEGNK|Genk
BE|BEGOS|Gosselies
BE|BEGRB|Grimbergen
BE|BEGRO|Groot Bijgaarden
BE|BEGVR|Gavere
BE|BEHAM|Hamsehoeven
BE|BEHAR|Haren, BE
BE|BEHBE|Hansbeke
BE|BEHBN|Hoboken, BE
BE|BEHCS|Harchies
BE|BEHCT|Haccourt
BE|BEHDK|Heindonk
BE|BEHEE|Heer
BE|BEHEJ|Harelbeke
BE|BEHER|Herentals
BE|BEHET|Herent
BE|BEHEX|Hemiksem
BE|BEHFB|Halle
BE|BEHGA|Houdeng-Aimeries
BE|BEHGG|Houdeng-Goegnies
BE|BEHKN|Helkijn
BE|BEHLU|Halluin
BE|BEHMB|Ham-sur-Sambre
BE|BEHMH|Hermalle-sous-Huy
BE|BEHMM|Hamme
BE|BEHNA|Handzame
BE|BEHNS|Hensies
BE|BEHOL|Hollain
BE|BEHPD|Hastiere-par-dela
BE|BEHRE|Havre
BE|BEHRP|Hourpes
BE|BEHRS|Herstal
BE|BEHSD|Hofstade
BE|BEHSL|Sint-Huibrechts-Lille
BE|BEHSS|Hasselt
BE|BEHTJ|Hautrage
BE|BEHTM|Hermeton-sur-Meuse
BE|BEHUM|Humbeek
BE|BEHUX|Houx
BE|BEHUY|Huy
BE|BEHVE|Hever
BE|BEHYB|Herdersem
BE|BEIAI|Denderhoutem
BE|BEIGE|Ingelmunster
BE|BEISR|Isieres
BE|BEITR|Itter (Ittre)
BE|BEITR|Ittre (Itter)
BE|BEIZG|Izegem
BE|BEJAK|Jupille-sur-Meuse
BE|BEJAM|Jambes
BE|BEJAV|Java
BE|BEJKP|Sint-Jacobs-Kapelle
BE|BEJPS|Jemeppe-sur-Sambre
BE|BEKAI|Kain
BE|BEKAN|Canne (Kanne)
BE|BEKAN|Kanne (Canne)
BE|BEKCT|Kachtem
BE|BEKDE|Kieldrecht
BE|BEKEK|Kruibeke
BE|BEKHN|Kerkhove
BE|BEKJK|Kortrijk
BE|BEKLE|Kaulille
BE|BEKMH|Kampenhout
BE|BEKNS|Knesselaere
BE|BEKOU|Kallo
BE|BEKPB|Kapelle-op-den-Bos
BE|BEKRN|Kuringen
BE|BEKRO|Kinrooi
BE|BEKSN|Kessenich
BE|BEKSR|Kluisbergen
BE|BEKUU|Kuurne
BE|BEKVE|Klein Veerle
BE|BEKWA|Kwaadmechelen
BE|BELAN|Lanaken
BE|BELAW|Lauwe
BE|BELBE|Lembeek
BE|BELBS|Lobbes
BE|BELDS|Landelies
BE|BELES|Lessines
BE|BELEU|Leuven
BE|BELFE|Leffinge
BE|BELGB|Langerbrugge
BE|BELGG|Liege
BE|BELGM|Landegem
BE|BELGO|Langerlo
BE|BELHK|Liefkenshoek
BE|BELIE|Lier, BE
BE|BELIL|Lillo
BE|BELIX|Lixhe
BE|BELML|Lommel
BE|BELNK|Lanklaar
BE|BELNY|Lanaye (Ternaaien)
BE|BELNY|Ternaaien (Lanaye)
BE|BELOK|Lokeren
BE|BELOT|Lot
BE|BELOZ|Lozen
BE|BELPG|Leopoldsburg
BE|BELPI|Laplaigne
BE|BELQA|Lanquesaint
BE|BELRG|Ledeberg
BE|BELSG|Lissewege
BE|BELUI|Lustin
BE|BELUM|Lummen
BE|BELUZ|Ladeuze
BE|BEMAN|Manage
BE|BEMAP|Marchienne-au-Pont
BE|BEMBY|Maubray
BE|BEMEE|Meer
BE|BEMEG|Meilegem
BE|BEMEH|Meerhout
BE|BEMEL|Melle
BE|BEMEN|Menen
BE|BEMEW|Moerbeke-Waas
BE|BEMFF|Maffle
BE|BEMGM|Meigem
BE|BEMGN|Moignelee
BE|BEMGS|Montignies-sur-Sambre
BE|BEMHN|Massenhoven
BE|BEMLD|Marche-les-Dames
BE|BEMLO|Mol
BE|BEMLY|Marly
BE|BEMMN|Maasmechelen
BE|BEMNO|Moen
BE|BEMQS|Mons
BE|BEMRB|Moerbrugge
BE|BEMRD|Merendree
BE|BEMRG|Maurage
BE|BEMRK|Merksem
BE|BEMRL|Merelbeke
BE|BEMRM|Merkem
BE|BEMRO|Mornimont
BE|BEMSI|Monsin
BE|BEMSJ|Molenbeek-Saint-Jean (Sint-Jans-Molenbeek)/Brussel (Bruxelles)
BE|BEMSJ|Sint-Jans-Molenbeek (Molenbeek-Saint-Jean)/Brussel (Bruxelles)
BE|BEMSK|Maaseik
BE|BEMSP|Mespelare
BE|BEMSR|Maisieres
BE|BEMSS|Monceau-sur-Sambre
BE|BEMUI|Muizen
BE|BEMZK|Moerzeke
BE|BENAM|Namur
BE|BENBA|Nimy
BE|BENFE|Neffe
BE|BENHA|Neerharen
BE|BENHY|Neuville-sous-Huy
BE|BENIE|Nieuwpoort
BE|BENIL|Niel
BE|BENMC|Nameche
BE|BENNV|Ninove
BE|BENRP|Neerpelt
BE|BENRT|Neeroeteren
BE|BENRY|Renory
BE|BENVH|Neder-Over-Heembeek
BE|BENVL|Nevele
BE|BENVN|Noeveren
BE|BENYL|Nijlen
BE|BEOBG|Oudenburg
BE|BEOBR|Obourg
BE|BEOBT|Ombret-Rawsa
BE|BEODE|Auderghem (Oudergem)/Brussel (Bruxelles)
BE|BEODE|Oudergem (Auderghem)/Brussel (Bruxelles)
BE|BEOEL|Oelegem
BE|BEOEV|Oevel
BE|BEOGS|Ollignies
BE|BEOHN|Ophoven
BE|BEOKG|Okegem
BE|BEOKP|Oostkamp
BE|BEOLE|Overboelare
BE|BEOLN|Olen, BE
BE|BEOOG|Ooigem
BE|BEOPI|Opitter
BE|BEOPY|Oupeye
BE|BEOQC|Oisquercq
BE|BEORR|Orroir
BE|BEOSG|Oeselgem
BE|BEOST|Oostende (Ostend)
BE|BEOST|Ostend (Oostende)
BE|BEOTH|Oud-Turnhout
BE|BEOTK|Oostkerke
BE|BEOTL|Oosterlo
BE|BEOUD|Oudenaarde
BE|BEOUG|Ougree
BE|BEOVE|Overpelt
BE|BEOZL|Onkerzele
BE|BEPAL|Paal
BE|BEPCL|Pont-a-Celles
BE|BEPCQ|Pecq
BE|BEPES|Peronnes
BE|BEPFE|Profondeville
BE|BEPKH|Pollinkhove
BE|BEPLB|Peronnes/Binche
BE|BEPLO|Pont-de-Loup
BE|BEPLY|Petit-Lanaye
BE|BEPME|Pommeroeul
BE|BEPML|Pamel
BE|BEPTP|Pijp Tabak
BE|BEPTS|Pottes
BE|BEPUU|Puurs
BE|BERAR|La Roche-en-Ardenne
BE|BERBE|Roesbrugge
BE|BERBX|Rebaix
BE|BERCI|Ramegnies-Chin
BE|BERCL|Richelle
BE|BERCT|Roucourt
BE|BEREK|Rekkem
BE|BEREQ|Erquelinnes
BE|BERGE|Reninge
BE|BERHA|Roesbrugge-Haringe
BE|BERIE|Rieme
BE|BERIJ|Rijkevorsel
BE|BERIN|Beringen
BE|BERJT|Rocourt
BE|BEROE|Roeselare
BE|BEROS|Roselies
BE|BEROU|Le Roeulx
BE|BEROX|Roux
BE|BERPM|Rupelmonde
BE|BERQS|Ronquieres
BE|BERTI|Retie
BE|BERUE|Ruien
BE|BERUI|Ruisbroek, BE
BE|BERUS|Rumst
BE|BERVE|Riviere
BE|BERVS|Ravels
BE|BESAN|Sint-Andries
BE|BESAS|Sint-Amands
BE|BESBE|Steenbrugge
BE|BESBG|Stambruges
BE|BESCE|Schilde
BE|BESCT|Schoten
BE|BESDP|Steendorp
BE|BESDT|Soudromont
BE|BESEN|Seneffe
BE|BESES|Seilles
BE|BESGM|Stasegem
BE|BESGX|Sclaigneaux
BE|BESHB|Schellebelle
BE|BESHL|Schelle
BE|BESHR|Schelderode
BE|BESJG|Sint-Job-in-'t-Goor
BE|BESJO|Sint-Jozef-Olen
BE|BESJR|Sint-Joris
BE|BESKA|Sint Katelijne Waver
BE|BESKR|Stokrooie
BE|BESLJ|Sas-Slijkens
BE|BESLN|Sint-Lenaarts
BE|BESLS|Salles
BE|BESLY|Sclayn
BE|BESML|Sint-Martens-Latem
BE|BESNE|Schoonaarde
BE|BESPE|Scheepsdale
BE|BESPI|Espierres (Spiere)
BE|BESPI|Spiere (Espierres)
BE|BESSB|Solre-sur-Sambre
BE|BESSK|Snaaskerke
BE|BESSN|Sclessin
BE|BESSO|Samson
BE|BESTT|Statte
BE|BESVG|Ruisbroek, BE SVG
BE|BESVN|Stevensvennen
BE|BETBE|Tournebride
BE|BETDK|Terdonk
BE|BETER|Ternat
BE|BETES|Tessenderlo
BE|BETET|Tertre
BE|BETFN|Teralfene
BE|BETGE|Tergnee
BE|BETGL|Tongerlo
BE|BETGN|Terhagen
BE|BETHE|Thieu
BE|BETHG|Tihange
BE|BETHU|Thuin
BE|BETIL|Tielrode
BE|BETIS|Tisselt
BE|BETLK|Tildonk
BE|BETLR|Tilleur
BE|BETMS|Tamines
BE|BETOB|Thorntonbank
BE|BETRG|Thorembais-les-Beguines
BE|BETRN|Doornik (Tournai)
BE|BETRN|Tournai (Doornik)
BE|BETSE|Temse
BE|BETSL|Tourinnes-St-Lambert
BE|BETTJ|Heultje
BE|BETUR|Turnhout
BE|BEUIT|Uitbergen
BE|BEVBG|Verbrande Brug
BE|BEVEU|Veurne
BE|BEVGL|Virginal-Samme
BE|BEVHN|Vroenhoven
BE|BEVIL|Vilvoorde
BE|BEVIT|Sankt Vith
BE|BEVLX|Vaulx
BE|BEVSB|Val Saint-Lambert
BE|BEVSH|Ville-sur-Haine
BE|BEVSL|Viersel
BE|BEVVI|Viesville
BE|BEVWZ|Veldwezelt
BE|BEVZI|Vezin
BE|BEW5R|Awirs
BE|BEWAA|Waasmunster
BE|BEWAH|Hoves
BE|BEWAN|Wanze
BE|BEWAR|Waregem
BE|BEWBR|Maransart
BE|BEWCG|Warcoing
BE|BEWDG|Wondelgem
BE|BEWDM|Waardamme
BE|BEWEE|Wingene
BE|BEWEL|Wellen
BE|BEWER|Wervik
BE|BEWET|Wetteren
BE|BEWEV|Wevelgem
BE|BEWGL|Wijgmaal
BE|BEWHT|Blaregnies
BE|BEWIH|Wichelen
BE|BEWIP|Wepion
BE|BEWIR|Wiers
BE|BEWJG|Wijnegem
BE|BEWLB|Willebroek
BE|BEWLM|Walem
BE|BEWLP|Wulpen
BE|BEWLT|Waulsort
BE|BEWND|Wandre
BE|BEWTH|Wintham
BE|BEXXX|RIS Inland waterways, BE
BE|BEYRT|Ivoz-Ramet
BE|BEYVO|Yvoir
BE|BEZBR|Zandbergen
BE|BEZEE|Zeebrugge
BE|BEZEL|Zelzate
BE|BEZER|Seraing
BE|BEZET|Zemst
BE|BEZGM|Zingem
BE|BEZLE|Zele
BE|BEZOD|Zolder
BE|BEZRM|Zomergem
BE|BEZTL|Zutendaal
BE|BEZUL|Zulte
BE|BEZUN|Zuen (Zuun)
BE|BEZUN|Zuun (Zuen)
BE|BEZVD|Zandvoorde
BE|BEZVT|Zandvliet
BE|BEZWE|Zwevegem
BE|BEZWL|Zwijndrecht, BE
BE|BEZWN|Zwijnaarde
BF|BFOB2|Ziniare
BG|BG4IG|Ignatievo
BG|BGAKH|Akhtopol
BG|BGBAL|Balchik
BG|BGBOJ|Burgas
BG|BGBSL|Byala Slatina
BG|BGGUR|Gurkovo
BG|BGKUK|Kuklen
BG|BGMAB|Marchevo
BG|BGNES|Nessebar
BG|BGNPO|Nikopol
BG|BGOKH|Oryakhovo
BG|BGPOD|Podayva
BG|BGRDU|Ruse
BG|BGS3W|Straldzha
BG|BGSLS|Silistra
BG|BGSOM|Somovit
BG|BGSOZ|Sozopol
BG|BGSVI|Svistov
BG|BGVAR|Varna
BG|BGVAZ|Varna-Zapad
BG|BGVID|Vidin
BG|BGVT4|Byala Cherkva
BG|BGXXX|RIS Inland waterways, BG
BH|BHAHD|Al Hidd
BH|BHGBQ|Al Muharraq
BH|BHKBS|Khalifa Bin Salman Port
BH|BHMIN|Mina Sulman Port
BH|BHSIT|Sitrah
BI|BICBK|Cibitoke
BJ|BJCOO|Cotonou
BJ|BJPTN|Porto-Novo
BJ|BJSEM|Seme Terminal
BL|BLSBH|Saint-Barthelemy
BM|BMBDA|Hamilton, BM
BM|BMFPT|Freeport, BM
BM|BMHBI|Harbour Island, BM
BM|BMKWF|Kings Wharf
BM|BMSAN|Sandys
BM|BMSEV|Devonshire
BM|BMSGE|Saint George, BM
BM|BMSOU|Southampton, BM
BN|BNBWN|Bandar Seri Begawan
BN|BNKUB|Kuala Belait
BN|BNLUM|Lumut, BN
BN|BNMUA|Muara
BN|BNSER|Seria
BN|BNTAS|Tanjong Selirong
BO|BOCPB|Copacabana
BO|BOGUQ|Guaqui
BO|BOHTJ|Huatajata
BO|BOPBU|Puerto Busch
BO|BOPPR|Puerto Perez
BO|BOPSZ|Puerto Suarez
BO|BOPTC|Puerto Carabuco
BO|BOPUR|Puerto Rico
BO|BOQJR|Puerto Quijarro
BO|BORBQ|Rurrenabaque
BO|BORIB|Riberalta
BO|BOTDD|Trinidad
BQ|BQBON|Bonaire
BQ|BQEUX|Sint Eustatius
BQ|BQGOT|Goto, BQ
BQ|BQKRA|Kralendijk
BQ|BQRIN|Dorp Rincon
BQ|BQSAB|Saba, BQ
BR|BRAAR|Acara
BR|BRABZ|Armacao dos Buzios
BR|BRACT|Alcantara
BR|BRACX|Acu Pt / Sao Joao da Barra
BR|BRADR|Angra dos Reis
BR|BRAFU|Afua
BR|BRAJU|Aracaju
BR|BRALT|Alenquer
BR|BRALU|Alumar Pt / Sao Luis
BR|BRAMM|Almeirim
BR|BRANA|Ananindeua
BR|BRANH|Anhembi
BR|BRANS|Araguatins
BR|BRANT|Antonina
BR|BRARB|Aratu Pt / Candeias
BR|BRARE|Areia Branca
BR|BRARU|Aracatuba
BR|BRATM|Altamira, BR
BR|BRAUN|Aruana
BR|BRAUS|Autazes
BR|BRBAC|Balneario Camboriu
BR|BRBAR|Barra dos Coqueiros
BR|BRBAZ|Barcelos
BR|BRBCE|Bacabeira
BR|BRBCT|Benjamin Constant
BR|BRBEA|Barreirinha
BR|BRBEI|Beruri
BR|BRBEL|Belem
BR|BRBIR|Bariri
BR|BRBLE|Belmonte, BR
BR|BRBOB|Borba
BR|BRBQQ|Barra, BR
BR|BRBSS|Balsas
BR|BRBVI|Benevides
BR|BRBVR|Boa Vista do Ramos
BR|BRBVS|Breves
BR|BRCAN|Canoas
BR|BRCAR|Coari
BR|BRCCS|Conchas
BR|BRCCX|Caceres
BR|BRCCY|Caracarai
BR|BRCDA|Codajas
BR|BRCDO|Cabedelo Pt / Joao Pessoa
BR|BRCFO|Cabo Frio
BR|BRCGA|Conceicao do Araguaia
BR|BRCGZ|Campos dos Goytacazes
BR|BRCHE|Chaves
BR|BRCHI|Cachoeira do Arari
BR|BRCLN|Carolina
BR|BRCMA|Cameta
BR|BRCMG|Corumba
BR|BRCPR|Cachoeira do Piria
BR|BRCQD|Charqueadas
BR|BRCRL|Caravelas
BR|BRCRY|Carauari
BR|BRCSL|Cachoeira do Sul
BR|BRCTM|Canutama
BR|BRCUO|Cubatao
BR|BRCVZ|Careiro da Varzea
BR|BRCZS|Cruzeiro do Sul
BR|BRDCS|Duque de Caxias
BR|BRERN|Eirunepe
BR|BRETA|Estrela
BR|BRFBA|Fonte Boa
BR|BRFEN|Fernando de Noronha
BR|BRFNO|Forno Pt / Arraial do Cabo
BR|BRFOR|Fortaleza
BR|BRGIA|Guaira
BR|BRGIB|Guaiba
BR|BRGJM|Guajara-Mirim
BR|BRGJR|Guajara
BR|BRGNS|Galinhos
BR|BRGRP|Gurupa
BR|BRGUA|Guamare
BR|BRGUJ|Guaruja
BR|BRHMA|Humaita
BR|BRIAR|Itacoatiara
BR|BRIBB|Imbituba
BR|BRIBE|Ilhabela
BR|BRIBT|Ibotirama
BR|BRIGU|Foz do Iguacu
BR|BRIIM|Itapemirim
BR|BRIMP|Imperatriz
BR|BRIOA|Itapoa
BR|BRIOS|Ilheus
BR|BRIPG|Itapiranga
BR|BRIQI|Itaqui Pt / Sao Luis
BR|BRIRB|Iranduba
BR|BRISA|Ilha Solteira
BR|BRITB|Itaituba
BR|BRITJ|Itajai
BR|BRITQ|Itaqui
BR|BRIXA|Ipixuna
BR|BRJAG|Jaguarao
BR|BRJAU|Jau
BR|BRJUR|Juruti
BR|BRJZO|Juazeiro
BR|BRLDR|Ladario
BR|BRLJI|Laranjal do Jari
BR|BRLRS|Linhares
BR|BRMAB|Maraba
BR|BRMAO|Manaus
BR|BRMAR|Maragogipe
BR|BRMAS|Maues
BR|BRMCP|Santana Pt / Macapa
BR|BRMCU|Macau, BR
BR|BRMCZ|Maceio
BR|BRMDD|Madre de Deus
BR|BRMEA|Macae
BR|BRMGT|Mangaratiba
BR|BRMNV|Mundo Novo
BR|BRMNX|Manicore
BR|BRMOS|Mossoro
BR|BRMOU|Moju
BR|BRMPR|Manacapuru
BR|BRMQR|Manaquiri
BR|BRMRC|Marica
BR|BRMTE|Monte Alegre
BR|BRNAA|Nhamunda
BR|BRNAO|Novo Airao
BR|BRNAT|Natal
BR|BRNON|Nova Olinda do Norte
BR|BRNOR|Praia Norte
BR|BRNTR|Niteroi
BR|BRNVP|Novo Aripuana
BR|BRNVT|Navegantes
BR|BROBI|Obidos
BR|BRPBD|Pato Bragado
BR|BRPBO|Porto Belo, BR
BR|BRPDM|Porto de Moz
BR|BRPEC|Pecem Pt / Sao Goncalo do Amarante
BR|BRPEO|Presidente Epitacio
BR|BRPET|Pelotas
BR|BRPIN|Parintins
BR|BRPIP|Pirapora
BR|BRPKY|Presidente Kennedy
BR|BRPMA|Ponta da Madeira Pt / Sao Luis
BR|BRPMH|Porto Murtinho
BR|BRPNG|Paranagua
BR|BRPNS|Pederneiras
BR|BRPNX|Panorama
BR|BRPNZ|Petrolina
BR|BRPOA|Porto Alegre
BR|BRPOL|Portel
BR|BRPOU|Ponta Ubu Pt / Anchieta
BR|BRPPN|Pontal do Parana
BR|BRPRH|Prainha
BR|BRPRM|Praia Mole Pt / Vitoria
BR|BRPRU|Paracuru
BR|BRPVH|Porto Velho
BR|BRPWA|Porto Acre
BR|BRPWR|Porto Walter
BR|BRRBR|Rio Branco
BR|BRRCH|Barra do Riacho Pt / Aracruz
BR|BRREC|Recife
BR|BRRGC|Araguacema
BR|BRRIG|Rio Grande, BR
BR|BRRIO|Rio de Janeiro
BR|BRRPO|Rio Pardo
BR|BRSEF|Senador Jose Porfirio
BR|BRSER|Serra, BR
BR|BRSFS|Sao Francisco do Sul
BR|BRSGM|Sao Miguel do Guama
BR|BRSGO|Sao Goncalo
BR|BRSIR|Santa Isabel do Rio Negro
BR|BRSLV|Salvaterra
BR|BRSMS|Sao Mateus, BR
BR|BRSNH|Santa Helena
BR|BRSPB|Itaguai Pt = Sepetiba Pt
BR|BRSPD|Sao Pedro
BR|BRSPV|Sao Paulo de Olivenca
BR|BRSSA|Salvador
BR|BRSSB|Sao Sebastiao do Uatuma
BR|BRSSI|Sao Simao
BR|BRSSO|Sao Sebastiao
BR|BRSSR|Santa Maria da Serra
BR|BRSSZ|Santos
BR|BRSTM|Santarem
BR|BRSTU|Santa Terezinha de Itaipu
BR|BRSUA|Suape Pt / Ipojuca
BR|BRSUE|Soure
BR|BRSVP|Santa Vitoria do Palmar
BR|BRTAQ|Taquari
BR|BRTBT|Tabatinga
BR|BRTFF|Tefe
BR|BRTFO|Triunfo
BR|BRTLD|Tailandia
BR|BRTLG|Tres Lagoas
BR|BRTMT|Porto Trombetas / Oriximina
BR|BRTNS|Tonantins
BR|BRTPW|Tapaua
BR|BRTRM|Tramandai
BR|BRTRO|Terra Roxa
BR|BRTST|Terra Santa
BR|BRTUB|Tubarao Pt / Vitoria
BR|BRUBT|Ubatuba
BR|BRURT|Urucurituba
BR|BRVDC|Vila do Conde Pt / Barcarena
BR|BRVDX|Vitoria do Xingu
BR|BRVGR|Varzea Grande
BR|BRVIE|Vila Bela da Santissima Trindade
BR|BRVIX|Vitoria
BR|BRVVE|Vila Velha
BR|BRXAA|Xambioa
BR|BRXQI|Xique-Xique
BR|BRYTR|Itamarati
BS|BSASD|Andros Town, Andros Island
BS|BSBKC|Bock Cay
BS|BSCBT|Cockburn Town
BS|BSCCZ|Chub Cay, Berry Islands
BS|BSCEL|Cape Eleuthera
BS|BSCLP|Clifton Point
BS|BSCOC|Little Stirrup Cay
BS|BSCOX|Congo Town
BS|BSCRI|Crooked Island
BS|BSELE|Eleuthera Island
BS|BSEXU|Great Exuma Island
BS|BSFPO|Freeport, Grand Bahama
BS|BSGGT|George Town, Great Exuma Island
BS|BSGHB|Governors Harbour, Eleuthera
BS|BSGHC|Great Harbour Cay
BS|BSGOC|Gorda Cay
BS|BSGSC|Great Stirrup Cay
BS|BSGTC|Green Turtle Cay
BS|BSHBI|Harbour Island, BS
BS|BSHMC|Little San Salvador
BS|BSIGA|Inagua
BS|BSLUC|Lucaya
BS|BSMAT|Matthew Town
BS|BSMHH|Marsh Harbour
BS|BSMYG|Mayaguana Island
BS|BSNAS|Nassau, BS
BS|BSOCE|Ocean Cay
BS|BSRSD|Rock Sound
BS|BSSAQ|San Andros
BS|BSSML|Stella Maris
BS|BSSRP|South Riding Point
BS|BSTBI|The Bight
BS|BSTCB|Treasure Cay, Great Abaco Island
BS|BSWKR|Walker's Cay
BS|BSWTD|West End
BS|BSZSA|San Salvador Island
BW|BWDUK|Dukwi
BW|BWMAH|Mahalapye
BY|BYKLK|Kletsk
BY|BYKYC|Kostyukovichi
BY|BYPIK|Pinsk
BY|BYRYA|Rechytsa
BY|BYSNM|Slonim
BY|BYVAW|Vawkavysk
BZ|BZBAR|Barranco
BZ|BZBGK|Big Creek
BZ|BZBZE|Belize City
BZ|BZCOL|Colinto
BZ|BZDGA|Dangriga
CA|CAAAB|Lac La Biche
CA|CAAAL|Alert Bay
CA|CAABL|Amberly
CA|CAABR|Rocky View County
CA|CAAGU|Aguathuna
CA|CAAHL|Apple Hill
CA|CAALK|Adlavik
CA|CAALO|L'Anse-au-Loup
CA|CAALV|Atholville
CA|CAAMH|Amherstburg
CA|CAANB|Andys Bay
CA|CAANZ|Anzac
CA|CAARB|Arctic Bay
CA|CAARC|Arnold's Cove
CA|CAARI|Arichat
CA|CAASQ|Asquith
CA|CAAVO|Avondale, CA
CA|CAAVP|Avonport
CA|CABAA|Bala
CA|CABAD|Baddeck
CA|CABAM|Bamberton
CA|CABAN|Barrington
CA|CABAT|Bathurst
CA|CABAY|Bayside (St Roberts)
CA|CABBB|Blubber Bay
CA|CABBU|Bay Bulls
CA|CABBY|Blind Bay
CA|CABC2|Bow City
CA|CABCK|Brockville
CA|CABCO|Baie Comeau
CA|CABCT|Bancroft
CA|CABCV|Beale Cove
CA|CABDF|Bedford
CA|CABDR|Bald Rock
CA|CABEA|Beaver Cove
CA|CABEC|Becancour
CA|CABEH|Beaver Harbour
CA|CABEL|Belledune
CA|CABFR|Beresford
CA|CABGT|Bagotville
CA|CABIN|Burrard Inlet
CA|CABJO|Baie-Johan-Beetz
CA|CABKA|Brocket
CA|CABKN|Brooklyn, CA
CA|CABLC|Bella Coola
CA|CABLD|Belwood
CA|CABLH|Blacks Harbour
CA|CABLK|Baker Lake
CA|CABLL|Beloeil, CA
CA|CABLR|Blind River
CA|CABLV|Belleville
CA|CABNI|Bowen Island
CA|CABOA|Bonavista
CA|CABOB|Bobcaygeon
CA|CABOJ|Saint-Bruno-Lac-Saint-Jean
CA|CABOR|Borden
CA|CABPO|Beach Point
CA|CABRD|Brentwood Bay
CA|CABRI|Britannia Beach
CA|CABRL|Burlington, CA
CA|CABRT|Broughton Is
CA|CABRW|Bridgewater, CA
CA|CABSK|Blackstock
CA|CABST|Bayside, Charlotte
CA|CABTF|Butterfly Bay
CA|CABTH|Bath, CA
CA|CABTT|Britt
CA|CABUA|Bull Arm
CA|CABUE|Bouctouche
CA|CABUI|Burin
CA|CABUK|Burks Falls
CA|CABUO|Burgeo
CA|CABUS|Burnside
CA|CABVE|Baie Verte
CA|CABWD|Botwood
CA|CABWV|Bowmanville
CA|CABYR|Bay Roberts
CA|CACAC|Cap-Chat
CA|CACAH|Canso
CA|CACAM|Campbell River
CA|CACAQ|Caraquet
CA|CACAT|Catalina
CA|CACAU|Coal Harbour
CA|CACBC|Come By Chance
CA|CACBF|Campbellford
CA|CACBG|Cobourg
CA|CACBK|Corner Brook
CA|CACBY|Carberry
CA|CACCB|Cowichan Bay
CA|CACCI|Crystal City
CA|CACCV|Comfort Cove
CA|CACDN|Cardinal
CA|CACDO|Cape Dorset
CA|CACFL|Cooper Cliff
CA|CACHA|Charlottetown
CA|CACHI|Chicoutimi
CA|CACHM|Chemainus
CA|CACHN|Chatham, CA
CA|CACHR|Chandler
CA|CACHS|Cohasset
CA|CACHT|Cheticamp
CA|CACHV|Churchill
CA|CACIL|Change Islands
CA|CACLB|Colborne
CA|CACLC|Clarke City
CA|CACLE|Clarenville
CA|CACLH|Clark's Harbour
CA|CACLR|Clyde River
CA|CACLT|Carleton
CA|CACMV|Carmanville
CA|CACOC|Contrecoeur
CA|CACOH|Country Harbour
CA|CACOL|Collingwood
CA|CACOM|Campbellton
CA|CACOP|Coppermine
CA|CACOR|Corunna
CA|CACOU|Courtenay
CA|CACOX|Comox
CA|CACPB|Campobello
CA|CACPT|Canaport
CA|CACPY|Cape Ray
CA|CACQ5|Preissac
CA|CACQA|Coteau du Lac
CA|CACQT|Conquitlam
CA|CACRA|Cranford
CA|CACRB|Carbonear
CA|CACRO|Crofton
CA|CACRR|Courtright
CA|CACSC|Cote-Sainte-Catherine
CA|CACSI|Cap-St-Ignace
CA|CACSJ|Coniston, CA
CA|CACSN|Clarkson
CA|CACST|Chester, CA
CA|CACTR|Chestermere
CA|CACUM|Cumberland Bay
CA|CACVA|Cleveland, CA
CA|CACWH|Cow Head
CA|CACWI|Cornwallis Is
CA|CACWL|Cornwall
CA|CACWT|Clearwater, CA
CA|CACYP|Coley's Point
CA|CADCS|Dorchester, CA
CA|CADDS|Saint-Davids
CA|CADEB|Deception Bay
CA|CADEI|Deer Island
CA|CADEL|Delta, CA
CA|CADHS|Dalhousie
CA|CADIG|Digby
CA|CADIL|Dildo
CA|CADLN|Dublin, CA
CA|CADSA|Denman Island
CA|CADWL|Dingwall, CA
CA|CAEBY|English Bay
CA|CAEDC|Edwards Cove
CA|CAEDI|Grande-Digue
CA|CAEEK|Belleisle Creek
CA|CAEIW|Wellington, CA
CA|CAEND|Endako
CA|CAENE|Erieau
CA|CAESQ|Esquimalt
CA|CAESX|Point-Escuminac
CA|CAETA|East Angus
CA|CAETN|Etang-du-Nord
CA|CAETZ|Etzikom
CA|CAEWT|Newton
CA|CAFAL|Fort Albany
CA|CAFAP|Father Point
CA|CAFCM|Kuujjuaq
CA|CAFFS|Fort Frances
CA|CAFKN|Fort Franklin
CA|CAFLR|Fall River, CA
CA|CAFLY|Fort Langley
CA|CAFMA|Fort MacKay
CA|CAFOG|Fogo
CA|CAFOR|Fortune
CA|CAFRE|Fredericton
CA|CAFRR|Fraser River
CA|CAFRV|Forestville, CA
CA|CAFSD|Fraser-Surrey Docks
CA|CAFSI|Fort Simpson
CA|CAFSM|Fort Smith
CA|CAFWL|Fort William, CA
CA|CAFWS|Fraser Wharves
CA|CAGAN|Gander
CA|CAGBT|Godbout
CA|CAGCA|Gros Cacouna
CA|CAGGS|Ganges
CA|CAGLB|Glace Bay
CA|CAGLT|Galt
CA|CAGMA|Grand Manan
CA|CAGNN|Rockport, CA
CA|CAGOH|Goderich
CA|CAGOO|Goose Bay
CA|CAGOR|Gold River, CA
CA|CAGPD|Port-Daniel - Gascons
CA|CAGPE|Gaspe
CA|CAGRB|Grand Bank
CA|CAGRS|Grindstone
CA|CAHAB|Hall Beach
CA|CAHAL|Halifax
CA|CAHAM|Hamilton, CA
CA|CAHAR|Harriet Harbour
CA|CAHBN|Hebron, CA
CA|CAHBR|Harbour Breton
CA|CAHCC|Hacketts Cove
CA|CAHEB|Hebertville
CA|CAHHB|Hants Harbour
CA|CAHIB|Hibernia
CA|CAHID|Hilda
CA|CAHLI|Herschel Island
CA|CAHMM|Hemmingford
CA|CAHMP|Hampden
CA|CAHOD|Holyrood
CA|CAHON|Harwood, CA
CA|CAHOP|Hopedale
CA|CAHPT|Hantsport
CA|CAHRE|Harbour Grace
CA|CAHRF|Horsefly
CA|CAHSP|Havre-Saint-Pierre
CA|CAHVR|Hanover
CA|CAHWS|Howe Sound
CA|CAIAM|Indian Arm
CA|CAIGL|Igloolik
CA|CAIKM|Inkerman
CA|CAILS|L'Ile-des-Soeurs (Nuns Island)
CA|CAIOC|Ioco
CA|CAION|Iona
CA|CAIQL|Iqaluit
CA|CAISL|Island Lake
CA|CAIVM|Invermere
CA|CAIVN|Irvine, CA
CA|CAJAC|Jackson Arm
CA|CAJEG|Jemseg
CA|CAJEI|Jervis Inlet
CA|CAKEE|Keene
CA|CAKHO|Key Harbour
CA|CAKIN|Kingston, CA
CA|CAKKR|Kinkora
CA|CAKLO|Kaslo
CA|CAKLY|Killarney
CA|CAKNE|Kinnear's Mills
CA|CAKOV|Kovik Bay
CA|CAKTM|Kitimat
CA|CAKVL|Kingsville
CA|CAKWI|King William Is
CA|CALAC|Lachine/Montreal
CA|CALAD|Ladysmith, CA
CA|CALAH|Lake Harbour
CA|CALAW|Lakeview
CA|CALAY|Lower Argyle
CA|CALB3|L'Anse-a-Beaufils
CA|CALCH|Lachute
CA|CALCO|Lacolle
CA|CALCP|Lockeport
CA|CALCV|Lower Cove
CA|CALDN|Ladner
CA|CALDS|Lansdowne
CA|CALDT|Lac-Drolet
CA|CALEV|Levis
CA|CALIC|Little Current
CA|CALIN|Little Narrows
CA|CALIV|Liverpool, CA
CA|CALLF|Clifford
CA|CALMD|Lomond
CA|CALMN|Leamington
CA|CALMW|La Salle
CA|CALNG|Langley
CA|CALOB|Lobo
CA|CALOH|Long Harbour
CA|CALOP|Long Pond
CA|CALOU|Louisbourg
CA|CALSE|Lakeshore, CA
CA|CALUN|Lunenburg
CA|CALVH|Laverlochere
CA|CALWB|Lowbanks
CA|CALWH|Lower Woods Harbour
CA|CALWP|Lewisporte
CA|CALZV|Lantzville
CA|CAMAB|Mabou
CA|CAMAG|Magog
CA|CAMAR|Marathon
CA|CAMBR|Main Brook
CA|CAMDB|Meldrum Bay
CA|CAMEB|Menzies Bay
CA|CAMET|Meteghan
CA|CAMFD|Meaford
CA|CAMGD|Magdalen Is
CA|CAMGH|Merigomish
CA|CAMGT|Sainte-Marguerite
CA|CAMHB|Mahone Bay
CA|CAMHN|Les Mechins
CA|CAMIB|Mission
CA|CAMID|Midland, CA
CA|CAMIH|Michipicoten
CA|CAMIR|Miramichi
CA|CAMLK|Millbank
CA|CAMNE|Matane
CA|CAMNI|Milne Inlet Port
CA|CAMNT|Moncton
CA|CAMOB|Morrisburg
CA|CAMOL|Mont-Louis
CA|CAMOU|Moosonee
CA|CAMRE|Montreal-Est
CA|CAMRI|Maple Ridge
CA|CAMSS|Masset
CA|CAMSV|Minesville
CA|CAMSW|Metiskow
CA|CAMTI|Malartic
CA|CAMTN|Marystown
CA|CAMTO|Minto
CA|CAMTQ|Mactaquac
CA|CAMTR|Montreal
CA|CAMUL|Mulgrave
CA|CAMUS|Musquodoboit Harbour
CA|CAMYO|Mindemoya
CA|CANAF|North Arm Fraser
CA|CANAI|Nain
CA|CANAK|Nakusp
CA|CANAN|Nanticoke
CA|CANBC|Notre-Dame-du-Bon-Conseil
CA|CANCT|Newcastle, CA
CA|CANCV|Norman's Cove
CA|CANDL|Notre-Dame-de-Lourdes
CA|CANGL|New Glasgow
CA|CANIA|Niagara Falls
CA|CANLS|Nelson, CA
CA|CANMT|Naramata
CA|CANNE|Nanoose Bay
CA|CANNO|Nanaimo
CA|CANOL|Niagara-on-the-Lake
CA|CANON|Shannon, CA
CA|CANRB|North Bend, CA
CA|CANRC|New Richmond
CA|CANS3|Neil's Harbour
CA|CANSY|North Sydney
CA|CANTR|Bantry, CA
CA|CANVK|Nanisivik
CA|CANWE|New Westminster
CA|CANWP|Argentia
CA|CAOAJ|Oakville, CA
CA|CAOAK|Oakville, CA OAK
CA|CAODE|Odessa, CA
CA|CAOFA|Ocean Falls
CA|CAOLS|Orleans
CA|CAOON|Halton Hills
CA|CAOPE|Port Hope
CA|CAOSH|Oshawa
CA|CAOTT|Ottawa
CA|CAOVR|Oliver
CA|CAOWS|Owen Sound
CA|CAPAB|Port Alberni
CA|CAPAC|Port Alice
CA|CAPAF|Port-Alfred
CA|CAPAP|Port au Port
CA|CAPAQ|Pointe-aux-Basques
CA|CAPAR|Parrsboro
CA|CAPAS|Paspebiac
CA|CAPBQ|Channel-Port aux Basques
CA|CAPCA|Port-Cartier
CA|CAPCO|Port Colborne
CA|CAPCR|Port Credit
CA|CAPDI|Pond Inlet
CA|CAPDL|Port-Daniel
CA|CAPDO|Saint-Pierre-de-l'Ile-d'Orleans
CA|CAPDV|Port Dover
CA|CAPEH|Pender Harbour
CA|CAPEL|Port Elgin
CA|CAPEW|Point Edward
CA|CAPFT|Pointe-Fortune
CA|CAPHL|Philipsburg, CA
CA|CAPHM|Pohenegamook
CA|CAPHW|Port Hawkesbury
CA|CAPHY|Port Hardy
CA|CAPIC|Picton, CA
CA|CAPMA|Port McNeill
CA|CAPME|Port-Menier
CA|CAPML|Port Mellon
CA|CAPMO|Port Moody/Vancouver
CA|CAPNE|Port Nelson, CA
CA|CAPNO|Pointe Noire, CA
CA|CAPNT|Pangnirtung
CA|CAPOA|Port Arthur, CA
CA|CAPOI|Pointe-Claire
CA|CAPOP|Pointe-au-Pic
CA|CAPOU|Pouce Coupe
CA|CAPOW|Powell River
CA|CAPPC|Pointe au Pic
CA|CAPPT|Prospect, CA
CA|CAPRE|Prescott
CA|CAPRG|Prince George
CA|CAPRP|Port Perry
CA|CAPRR|Prince Rupert
CA|CAPRS|Parry Sound
CA|CAPSI|Port Simpson
CA|CAPST|Port Stanley, CA
CA|CAPSV|Pleasantville
CA|CAPTA|Tahsis
CA|CAPTB|Patricia Bay
CA|CAPTD|Portugal Cove
CA|CAPTE|Port Edward, CA
CA|CAPTH|Penetanguishene
CA|CAPTN|Portneuf
CA|CAPTO|Pictou
CA|CAPTU|Point Tupper
CA|CAPUG|Pugwash
CA|CAPWE|Port Weller
CA|CAPXT|Pointe-aux-Trembles
CA|CAQCH|Queen Charlotte
CA|CAQCS|Saint-Bernard-de-Michaudville
CA|CAQLE|Les Escoumins
CA|CAQTS|Quatsino
CA|CAQUE|Quebec
CA|CARAM|Ramea
CA|CARBN|Robinsons
CA|CARBY|Red Bay, CA
CA|CARCD|Rockwood
CA|CARDL|Riviere-du-Loup
CA|CAREB|Resolute Bay
CA|CAREL|La Relance
CA|CARIM|Rimouski
CA|CARIT|Rankin Inlet
CA|CAROA|Roaches Line
CA|CAROD|Roddickton
CA|CARPO|Rossport
CA|CARRC|Red Rock
CA|CARRE|Chateau-Richer
CA|CARSV|Robertsonville
CA|CARTB|Robert's Bank
CA|CARUI|Rupert Inlet
CA|CARUS|Ruskin
CA|CAS8A|Saint Albert
CA|CASAD|Saint-Andrews
CA|CASAG|Saguenay
CA|CASAT|Saint-Anthony
CA|CASAU|Saint-Augustin
CA|CASBD|Saint-Bernard
CA|CASBH|Sandy Beach
CA|CASBU|Shelburne, CA
CA|CASCA|Saint-Catharines
CA|CASCP|Saint-Christophe-d'Arthabaska
CA|CASCT|Sainte-Catherine
CA|CASDM|Sainte-Anne-des-Monts
CA|CASDN|Saint-Damien-de-Brandon
CA|CASDY|Sidney, CA
CA|CASEB|Seven Islands Bay
CA|CASED|Sedgewick
CA|CASEI|Sept-Iles
CA|CASEL|Selkirk
CA|CASEM|Seldom
CA|CASEU|Saint-Eustache
CA|CASF2|Sanford, CA
CA|CASFI|Sainte-Famille
CA|CASFR|Saint-Francois-du-Lac
CA|CASFX|Saint-Felix-de-Valois
CA|CASHE|Shediac
CA|CASHH|Sheet Harbour
CA|CASHP|Shippegan
CA|CASHV|Shannonville
CA|CASIC|Simcoe
CA|CASID|Saint-Isidore
CA|CASIM|Imperial
CA|CASIO|Sicamous
CA|CASJB|Saint-John
CA|CASJF|Saint-John's
CA|CASKE|Saint-Anne-de-Kent
CA|CASKI|Charlotte (Skidegate)
CA|CASKL|Lower Sackville
CA|CASLB|Shelburne, CA SLB
CA|CASLK|Split Lake
CA|CASLT|Saint-Lambert
CA|CASLW|Saint-Lawrence
CA|CASMS|Saint-Marys
CA|CASMT|Stormont
CA|CASNI|Sarnia
CA|CASNV|Shaunavon
CA|CASOM|Sombra
CA|CASOO|Sooke
CA|CASOR|Sorel
CA|CASOU|Souris
CA|CASPA|Saint-Pascal
CA|CASPD|Springdale
CA|CASPI|Saint-Pierre, CA
CA|CASPN|Spaniards Bay
CA|CASPR|Spragge
CA|CASQA|Squamish
CA|CASRA|Saint-Roch-de-l'Achigan
CA|CASRO|Saint-Romuald-d'Etchemin
CA|CASRS|Saint-Peters
CA|CASSM|Sault-Sainte-Marie
CA|CASSP|Sandspit
CA|CASST|Saint-Shotts
CA|CAST3|Saint-Felix-de-Kingsey
CA|CAST6|Sorel-Tracy
CA|CASTC|Stoney Creek
CA|CASTD|Saint-Armand
CA|CASTH|Saint-Thomas
CA|CASTK|Stockton, CA
CA|CASTS|Saint-Stephen
CA|CASTV|Stephenville
CA|CASTW|Stewart
CA|CASUD|Sudbury
CA|CASUM|Summerside
CA|CASUY|Surrey
CA|CASVD|Sainte-Victoire-de-Sorel
CA|CASYD|Sydney, CA
CA|CASYI|Stoney Island
CA|CASYL|Sylvan Lake
CA|CASYW|Sayward
CA|CASZT|Saint-Zotique
CA|CATAD|Tadoussac
CA|CATAS|Tasu
CA|CATBY|Thornbury
CA|CATCV|Tilt Cove
CA|CATEX|Texada Island
CA|CATHA|Thamesford
CA|CATHD|Thorold
CA|CATHH|Three Hills
CA|CATHL|Thornhill, CA
CA|CATHU|Thunder Bay
CA|CATJN|Tring Jonction
CA|CATLB|Tilbury Is
CA|CATNG|Tingwick
CA|CATOR|Toronto, CA
CA|CATRB|Trinity Bay
CA|CATRC|Tracy
CA|CATRO|Trochu
CA|CATRR|Trois-Rivieres (Three Rivers)
CA|CATTC|Trenton
CA|CATTL|Thetis Island
CA|CATUK|Tuktoyaktuk
CA|CATWI|Twillingate
CA|CATWN|Thawwassen
CA|CAUCL|Ucluelet
CA|CAUPT|Upton
CA|CAVAN|Vancouver, CA
CA|CAVCH|Vercheres
CA|CAVIC|Victoria, CA
CA|CAVIH|Victoria Harbour
CA|CAVLF|Valleyfield
CA|CAVND|Vananda
CA|CAVOB|Voisey's Bay
CA|CAVOS|Prevost
CA|CAW4C|Saint-Gedeon
CA|CAWAI|Watson Is
CA|CAWAL|Wallaceburg
CA|CAWDR|Windsor, CA
CA|CAWEL|Welland, CA
CA|CAWEP|Welshpool, CA
CA|CAWEY|Weymouth, CA
CA|CAWHF|Whitefish
CA|CAWHH|Whiffen Head
CA|CAWHI|Whitby, CA
CA|CAWIG|Wingham, CA
CA|CAWND|Windsor, CA WND
CA|CAWNP|Winnipeg
CA|CAWOO|Woodfibre
CA|CAWTN|Walton
CA|CAWTO|Westport, CA
CA|CAWVR|West Vancouver
CA|CAWWO|Wildwood
CA|CAXJH|Saint-Joseph-de-Beauce
CA|CAXVX|Emerald Park
CA|CAXZC|Saint-Isidore d'Auckland
CA|CAYCB|Cambridge Bay
CA|CAYCS|Chesterfield Inlet
CA|CAYDH|Daniels Harbour
CA|CAYEK|Arviat
CA|CAYGZ|Grise Fiord
CA|CAYHK|Gjoa Haven
CA|CAYKT|Klemtu
CA|CAYMD|Mould Bay
CA|CAYMH|Mary's Harbour
CA|CAYRH|Yarmouth, CA
CA|CAYWM|Williams Harbour
CA|CAYXN|Whale Cove
CA|CAYZS|Coral Harbour
CA|CAZCR|Saint-Charles-sur-Richelieu
CA|CAZEB|Zeballos
CA|CAZFT|Forest
CA|CAZTI|Saint-Tite
CA|CAZYE|Yamachiche
CC|CCCCK|Cocos Islands
CD|CDBNW|Banana
CD|CDBOA|Boma, CD
CD|CDFIH|Kinshasa
CD|CDMAT|Matadi
CD|CDMHB|Moho Bilondo
CD|CDMKL|Makala
CF|CFTOG|Togo
CG|CGDJE|Djeno Terminal
CG|CGMOS|Mossaka
CG|CGNKO|N'Kossa Terminal
CG|CGOUE|Ouesso
CG|CGOYO|Oyo, CG
CG|CGPNR|Pointe Noire, CG
CG|CGYOM|Yombo
CH|CHBA8|Ballwil
CH|CHBIB|Biberist
CH|CHBIR|Birrwil
CH|CHBLY|Blonay
CH|CHBRU|Brunnen
CH|CHBRZ|Bad Ragaz
CH|CHBSL|Basel
CH|CHBSM|Bretigny-sur-Morrens
CH|CHBTT|Brutten
CH|CHBUR|Bursinel
CH|CHCBL|Collonge-Bellerive
CH|CHCHE|Chevenez
CH|CHCHS|Chesieres
CH|CHCOP|Coppet
CH|CHCVT|Couvet
CH|CHDOT|Dottingen
CH|CHDSF|Epalinges
CH|CHEPS|Epesses
CH|CHERB|Erlenbach
CH|CHFEM|Feldmeilen
CH|CHFLA|Flasch
CH|CHGEL|Lancy
CH|CHGRG|Gorgier
CH|CHGTT|Guttingen
CH|CHHBG|Herrliberg
CH|CHHHM|Cham
CH|CHHTE|Hauterive
CH|CHJJO|Melide
CH|CHK3L|Kollbrunn
CH|CHKPP|Koppigen
CH|CHKRZ|Kreuzlingen
CH|CHKSS|Kussnacht
CH|CHLDO|Le Landeron
CH|CHLLU|Le Lieu
CH|CHMAU|Maur
CH|CHMDF|Mannedorf
CH|CHMIG|Miege
CH|CHMLN|Meilen
CH|CHMWA|Meisterschwanden
CH|CHN66|Choindez
CH|CHNDB|Niederbipp
CH|CHNEF|Nafels
CH|CHODB|Oberried am Brienzersee
CH|CHPOR|Porto Ronco
CH|CHRGT|Rougemont
CH|CHRGU|Klingnau
CH|CHRMH|Romanshorn
CH|CHRNB|Reichenbach
CH|CHRRN|Raron
CH|CHSAS|Saint-Aubin-Sauges
CH|CHSEN|Schenkon
CH|CHSMK|Schmerikon
CH|CHSSV|Saint-Sulpice
CH|CHSTA|Stansstad
CH|CHSTI|Steinhausen
CH|CHTAN|Twann
CH|CHTTG|Salenstein
CH|CHTZE|Utzenstorf
CH|CHUKS|Uetikon am See
CH|CHVAU|Vaumarcus
CH|CHVS5|Villaz-Saint-Pierre
CH|CHVSX|Versoix
CH|CHVZU|Vitznau
CH|CHWCW|Walchwil
CH|CHWLO|Wurenlos
CH|CHXRE|Aeugst am Albis
CH|CHXXX|RIS Inland waterways, CH
CH|CHXZX|Ibach
CI|CIABJ|Abidjan
CI|CIASS|Assinie-Mafia
CI|CIBAO|Baobab Terminal
CI|CIDAB|Dabou
CI|CIESP|Espoir
CI|CIFRE|Fresco
CI|CIGBA|Gbabam
CI|CIGLU|Grand Lahou
CI|CIJAC|Jacqueville
CI|CIKOS|Kosagi
CI|CIPBT|Port-Bouet
CI|CISPY|San-Pedro
CI|CIZSS|Sassandra
CK|CKAIT|Aitutaki
CK|CKAIU|Atiu
CK|CKARU|Arutunga
CK|CKMGS|Mangaia
CK|CKMOI|Mitiaro Island
CK|CKRAR|Rarotonga
CL|CLACH|Achao
CL|CLANF|Antofagasta
CL|CLARA|Arauco
CL|CLARI|Arica, CL
CL|CLAYA|Ayacara
CL|CLBAG|Bahia San Gregorio
CL|CLBAR|Barquito
CL|CLBLR|Bahia Laredo
CL|CLCAA|Calderilla
CL|CLCAL|Caleta Patillos
CL|CLCBC|Calbuco
CL|CLCCA|Chacao
CL|CLCCP|Concepcion, CL
CL|CLCDV|Curaco de Velez
CL|CLCGR|Cruz Grande
CL|CLCHB|Chacabuco
CL|CLCHI|Chiguayante
CL|CLCHO|Chonchi
CL|CLCHR|Cabo de Hornos
CL|CLCIS|Puerto Cisnes
CL|CLCLD|Caldera, CL
CL|CLCLR|Caleta Clarencia
CL|CLCNL|Coronel
CL|CLCNR|Chanaral
CL|CLCNX|Cabo Negro
CL|CLCOL|Caleta Coloso
CL|CLCPO|Copiapo
CL|CLCQQ|Coquimbo
CL|CLCRH|Carahue
CL|CLCRR|Corral
CL|CLCST|Constitucion
CL|CLDCH|Dalcahue
CL|CLEDE|Puerto Eden
CL|CLGUA|Guaitecas
CL|CLGYC|Guayacan
CL|CLHSO|Huasco
CL|CLHUH|Hualaihue
CL|CLIPC|Isla de Pascua
CL|CLIQQ|Iquique
CL|CLISG|Isla Guarello
CL|CLJFZ|Juan Fernandez
CL|CLKNA|Vina del Mar
CL|CLLEB|Lebu
CL|CLLIA|Llanquihue
CL|CLLLI|Llico
CL|CLLOH|Paso Lago O'Higgins/O'Higgins
CL|CLLOS|Los Vilos
CL|CLLQN|Lirquen
CL|CLLSC|La Serena
CL|CLLTA|Lota
CL|CLLVT|Los Vientos
CL|CLMIC|Michilla
CL|CLMJS|Mejillones
CL|CLMLI|Melinka
CL|CLMLL|Maullin
CL|CLNAL|Nueva Aldea
CL|CLOHI|O'Higgins
CL|CLOVL|Ovalle
CL|CLPAG|Puerto Angamos
CL|CLPAN|Panguipulli
CL|CLPAT|Puerto Patache
CL|CLPCH|Puerto Chacabuco
CL|CLPCK|Pecket
CL|CLPEO|Penco
CL|CLPGA|Pargua
CL|CLPIS|Pisagua
CL|CLPMC|Puerto Montt
CL|CLPNT|Puerto Natales
CL|CLPOC|Puerto Octay
CL|CLPOS|Posesion
CL|CLPPD|Punta Padrones
CL|CLPPY|Puerto Percy
CL|CLPQD|Puqueldon
CL|CLPTC|Punta Chungo
CL|CLPTE|Quellon (Puerto Quellon)
CL|CLPTI|Patillos
CL|CLPUQ|Punta Arenas
CL|CLPVS|Puerto Varas
CL|CLQCO|Quinchao
CL|CLQLN|Queilen
CL|CLQMC|Quemchi
CL|CLQTV|Quintero
CL|CLQUV|Quellon Viejo
CL|CLRAF|Rauco
CL|CLSAA|Saavedra
CL|CLSAI|San Antonio, CL
CL|CLSVE|San Vicente, CL
CL|CLTAL|Talcahuano
CL|CLTLX|Talca
CL|CLTOM|Tome
CL|CLTON|Tongoy
CL|CLTOQ|Tocopilla
CL|CLTOR|Tortel
CL|CLTPT|Tres Puentes
CL|CLTTC|Taltal
CL|CLVAP|Valparaiso
CL|CLVIL|Villarrica
CL|CLVNT|Ventanas
CL|CLWCA|Castro
CL|CLWCH|Chaiten
CL|CLWPA|Puerto Aisen
CL|CLWPU|Puerto Williams
CL|CLZAL|Valdivia
CL|CLZOS|Osorno
CL|CLZUD|Ancud
CM|CMDLA|Douala
CM|CMGOU|Garoua
CM|CMKBI|Kribi
CM|CMKOL|Kole Terminal
CM|CMKUM|Kumba
CM|CMLIM|Limbe
CM|CMLIT|Limboh Terminal
CM|CMMOU|Moudi Terminal
CM|CMTKC|Tiko
CN|CNAIN|Huaiyin
CN|CNAJG|Aojiang Pt
CN|CNANG|Huangxian
CN|CNANQ|Anqiu
CN|CNANT|Anting
CN|CNAPP|Anpu
CN|CNAQG|Anqing
CN|CNASW|Aoshanwei
CN|CNBAH|Bahe
CN|CNBAU|Baxu
CN|CNBCG|Baiceng
CN|CNBCO|Bacao
CN|CNBDG|Badong
CN|CNBEI|Beilun
CN|CNBHE|Buhe
CN|CNBHT|Tieshan
CN|CNBHX|Binhai
CN|CNBIC|Beicun
CN|CNBIH|Beihai Pt
CN|CNBIJ|Beijiao
CN|CNBIY|Beiyao
CN|CNBLG|Beilun Pt
CN|CNBLI|Bali, CN
CN|CNBLO|Bailuo
CN|CNBLX|Honghai Pt
CN|CNBMJ|Baimajing
CN|CNBOA|Boao
CN|CNBSD|Baoshan Pt
CN|CNBSE|Baise
CN|CNBSI|Baishi
CN|CNBSP|Basuo Pt
CN|CNBYA|Bayan
CN|CNBYG|Baiyang
CN|CNBYN|Binyang
CN|CNBYQ|Bayuquan
CN|CNBZG|Bozhong
CN|CNCAH|Changhua
CN|CNCBG|Chen Barag
CN|CNCBI|Chibi
CN|CNCDH|Changdianhekou
CN|CNCFD|Caofeidian Pt
CN|CNCFF|Suidong
CN|CNCGJ|Changjing
CN|CNCGM|Chongming
CN|CNCGS|Changshu Pt
CN|CNCGW|Cangwu
CN|CNCGZ|Chongzuo
CN|CNCHE|Chengaogang
CN|CNCHI|Chizhou
CN|CNCHQ|Chongqing Pt
CN|CNCHS|Chuanshan
CN|CNCHU|Chaohu
CN|CNCHX|Chengxi
CN|CNCHY|Chaoyang Pt
CN|CNCHZ|Chuzhou
CN|CNCIG|Chenjiagang
CN|CNCIV|Civet / Guandong
CN|CNCIX|Cixi
CN|CNCJA|Congjiang
CN|CNCJG|Caojing
CN|CNCJI|Chengjiang
CN|CNCLJ|Chenglingji Pt
CN|CNCNG|Chengde
CN|CNCNX|Xinxu
CN|CNCOZ|Chaozhou
CN|CNCQI|Chongqing
CN|CNCSH|Changsha
CN|CNCSJ|Changshou, CN
CN|CNCSL|Laiwu
CN|CNCSO|Changshou, CN CSO
CN|CNCUM|Chumen
CN|CNCUN|Chencun
CN|CNCWN|Chiwan Pt
CN|CNCYH|Haimen, CN
CN|CNCZX|Changzhou
CN|CNDAA|Dagang
CN|CNDAG|Dalian Pt
CN|CNDAL|Dalian
CN|CNDAN|Daan
CN|CNDAS|Dashihuagang
CN|CNDAX|Daxie Pt
CN|CNDAY|Dayawan
CN|CNDBG|Dongbang
CN|CNDBX|Bohe
CN|CNDCB|DA CHAN BAY
CN|CNDCG|Ducheng
CN|CNDDD|Dadeng I.
CN|CNDDG|Dandong, CN
CN|CNDDK|Dadukou
CN|CNDDP|Didu
CN|CNDDW|Dongdaiwan
CN|CNDDZ|Dandong, CN DDZ
CN|CNDEF|Defeng
CN|CNDEZ|Dezhou
CN|CNDFA|Dongfang
CN|CNDFG|Dafeng
CN|CNDFN|Dongfeng
CN|CNDGG|Dongguan
CN|CNDGN|Donggang
CN|CNDGP|Dongping
CN|CNDGU|Donggu
CN|CNDHD|Douhudi
CN|CNDHP|Dahuangpu
CN|CNDHU|Danzhou
CN|CNDIA|Digang
CN|CNDIZ|Dadingzi
CN|CNDJA|Dongjiakou
CN|CNDJG|Dongjiang Port Area
CN|CNDJI|Dajing
CN|CNDJK|Dongjiangkou
CN|CNDJO|Daojiao
CN|CNDJT|Dongjiaotou Pt
CN|CNDLD|Dalu Island
CN|CNDLI|Dongliu
CN|CNDMJ|Jingan
CN|CNDMX|Xinhuan
CN|CNDMY|Damaiyu
CN|CNDNG|Donghai
CN|CNDNT|Dantu
CN|CNDOP|Donglian Port
CN|CNDOU|Doumen Pt
CN|CNDOX|Dongxing
CN|CNDOZ|Dongzhang
CN|CNDPG|Dapeng
CN|CNDQD|Daqindao
CN|CNDSA|Dasha
CN|CNDSB|Dongsunba
CN|CNDSH|Dongshi, CN
CN|CNDSI|Dongshi, CN DSI
CN|CNDSN|Dongshan Pt
CN|CNDSO|Dasong
CN|CNDTZ|Dataizi
CN|CNDWN|Dawan
CN|CNDXU|Daxu
CN|CNDYI|Dayi
CN|CNDYN|Dongying
CN|CNDYW|Dayaowan
CN|CNDZM|Danzhimatou
CN|CNEBA|Erba
CN|CNECG|Echeng
CN|CNEGN|Ergun
CN|CNENP|Hengban
CN|CNETK|Ertaokou
CN|CNEZH|Ezhou
CN|CNFAG|Fugang
CN|CNFAN|Fangcheng Pt
CN|CNFCH|Fengcheng
CN|CNFDU|Fengdu
CN|CNFJE|Fengjie
CN|CNFKI|Fengkai
CN|CNFKJ|Jiangkou, CN
CN|CNFLG|Fuling
CN|CNFNG|Fuyong
CN|CNFQX|Xialong
CN|CNFRT|Foshan New Pt
CN|CNFSA|Fushan
CN|CNFSI|Fusui
CN|CNFUC|Fucheng
CN|CNFUJ|Fujin
CN|CNFUY|Fuyuan
CN|CNFWN|Fuwan
CN|CNFXG|Fuxing
CN|CNFZG|Fuzhou Pt
CN|CNFZH|Fuzhou
CN|CNFZL|Dantou
CN|CNFZX|Fuzhouxingang
CN|CNGAO|Gaogang
CN|CNGBG|Guanbu Pt
CN|CNGBT|Guangbaotong
CN|CNGCH|Guancheng
CN|CNGDI|Gedian
CN|CNGGK|Gongkou
CN|CNGGN|Gongan
CN|CNGGU|Gongguan
CN|CNGGZ|Guangzhou
CN|CNGHI|Guanghai Pt
CN|CNGIS|Guishan
CN|CNGLG|Gaoleng
CN|CNGLI|Guangli
CN|CNGLN|Gaolan, CN
CN|CNGNA|Guang'ao
CN|CNGNG|Guangning, CN
CN|CNGNI|Guangning, CN GNI
CN|CNGOG|Gongming
CN|CNGOM|Gaoming Pt
CN|CNGON|Gaolan, CN GON
CN|CNGPG|Guiping
CN|CNGSA|Cangshan
CN|CNGSH|Gaosha
CN|CNGUG|Guigang
CN|CNGUI|Guilin
CN|CNGUL|Gangluan
CN|CNGUT|Guangdong Terminal
CN|CNGYN|Nanan
CN|CNGYO|Guanyao
CN|CNGZC|Guangzhouchuanchang
CN|CNGZE|Guzhen
CN|CNGZG|Guangzhou Pt
CN|CNHAQ|Huangqi/Nanhai
CN|CNHAS|Heshan
CN|CNHBG|Harbin Pt
CN|CNHCN|Huachuan
CN|CNHDG|Huadu Pt
CN|CNHDN|Haidian
CN|CNHEK|Heihe
CN|CNHGA|Honghua
CN|CNHGG|Hongguang Pt
CN|CNHGJ|Huangjiang, CN
CN|CNHGN|Haigeng
CN|CNHHT|Haitian Terminal/ Xiamen
CN|CNHID|Huidong Pt
CN|CNHIG|Haikou Pt
CN|CNHIJ|Huaiji
CN|CNHIK|Huikou
CN|CNHIM|Haimiao
CN|CNHJI|Huangjiang, CN HJI
CN|CNHKO|Haikou
CN|CNHKU|Hukou, CN
CN|CNHLE|Hulan Ergi
CN|CNHLI|Huailai
CN|CNHLJ|Jinghai
CN|CNHLW|Heliwei
CN|CNHME|Haimen, CN HME
CN|CNHMN|Humen Pt
CN|CNHNH|Huanghua
CN|CNHNI|Hengli
CN|CNHNS|Huanshi
CN|CNHOD|Hongdu
CN|CNHOH|Honghu
CN|CNHOQ|Hongqi
CN|CNHOU|Houjie
CN|CNHRN|Harbin
CN|CNHSC|Shaoguan New Pt
CN|CNHSI|Huangshi Pt
CN|CNHSK|Huangsangkou
CN|CNHSN|Heshan Pt
CN|CNHST|Heishantou
CN|CNHTG|Hetang
CN|CNHTO|Haitou
CN|CNHUA|Huangpu Pt
CN|CNHUD|Huludao
CN|CNHUE|Huchen
CN|CNHUH|Huanghua Pt
CN|CNHUI|Huizhou
CN|CNHUL|Hulin
CN|CNHUM|Huma
CN|CNHUN|Huangpu New Port
CN|CNHUP|Huo Pt
CN|CNHUS|Huashi
CN|CNHUY|Huayang
CN|CNHXA|Hengxian
CN|CNHXE|Haoxue
CN|CNHXG|Haikou New Pt
CN|CNHYN|Huangyan
CN|CNHZH|Huzhou
CN|CNHZO|Huangzhou
CN|CNHZU|Houzhu
CN|CNIMA|Baimao
CN|CNING|Xinyang
CN|CNJAA|Jiang'an
CN|CNJAX|Jiaxing
CN|CNJAY|Jiayin
CN|CNJBI|Jianbi
CN|CNJCH|Jiangcheng
CN|CNJCN|Jiangchuan
CN|CNJDR|Quxi
CN|CNJES|Jieshi
CN|CNJGJ|Jiangjin
CN|CNJGU|Jinguzhou
CN|CNJGY|Jiangyin
CN|CNJHA|Jinhua
CN|CNJHK|Jinhekou
CN|CNJIA|Jiangyin Pt
CN|CNJIJ|Jingjiang
CN|CNJIP|Jiangping
CN|CNJIS|Jiangshan Pt
CN|CNJIU|Jiujiang, CN
CN|CNJIZ|Jiazi
CN|CNJKO|Jiangkou, CN JKO
CN|CNJLI|Jianli
CN|CNJLP|Jiulongpo Pt
CN|CNJLY|Luoyuanwan
CN|CNJMN|Jiangmen
CN|CNJMS|Jiamusi Pt
CN|CNJMU|Jimusi
CN|CNJMY|Jimiya
CN|CNJNG|Jining
CN|CNJNH|Jinhaian
CN|CNJNL|Jinli
CN|CNJNZ|Jinzhou Pt
CN|CNJOG|Jinghong
CN|CNJOK|Jiaokou
CN|CNJPI|Jinpai
CN|CNJPU|Jiangpu
CN|CNJRG|Jurong, CN
CN|CNJSG|Jiaoshan Pt
CN|CNJTG|Jingtang Pt
CN|CNJTO|Jiantiao
CN|CNJUJ|Jiujiang, CN JUJ
CN|CNJUL|Jiuli
CN|CNJUZ|Jiuzhen
CN|CNJXN|Jiao Xin
CN|CNJZK|Jingzhou Pt
CN|CNJZU|Jiuzhou Pt
CN|CNKFG|Kaifeng
CN|CNKMN|Kanmen
CN|CNKZG|Kangzhou Pt
CN|CNLAL|Laolong
CN|CNLCP|Lucheng Pt
CN|CNLDK|Laodukou
CN|CNLFN|Lufeng
CN|CNLGA|Long'an
CN|CNLGI|Longhai
CN|CNLGU|Longguan
CN|CNLGW|Longwu
CN|CNLGY|Longyan Pt
CN|CNLID|Lidao
CN|CNLIH|Lianhuashan Pt
CN|CNLIJ|Lijiang
CN|CNLIU|Liuyang
CN|CNLIZ|Lianzhou
CN|CNLJD|Liujiadu
CN|CNLJK|Luanjiakou
CN|CNLJN|Liujing
CN|CNLJP|Liujia Pt
CN|CNLJQ|Qianyu
CN|CNLJT|Luojingtan
CN|CNLJY|Yingzai
CN|CNLKP|Liukou Pt
CN|CNLKU|Longkou Pt
CN|CNLLI|Liling
CN|CNLMG|Wenling Longmen Port
CN|CNLMN|Longmen
CN|CNLNH|Linhai
CN|CNLNN|Lunan
CN|CNLNS|Lanshi
CN|CNLOH|Luohuang
CN|CNLOZ|Longzhou
CN|CNLPG|Mouping
CN|CNLPP|Longping Pt
CN|CNLQI|Luoqi
CN|CNLSH|Lushun New Pt
CN|CNLSN|Lanshan Pt
CN|CNLSX|Xincun
CN|CNLTP|Letianxi Pt
CN|CNLUB|Luobei
CN|CNLUD|Liudu
CN|CNLUH|Lu-hua Shan
CN|CNLUI|Lisui
CN|CNLUN|Lu'an
CN|CNLUS|Lusi
CN|CNLUU|Leliu
CN|CNLUZ|Luzhou
CN|CNLXH|Laoxiahe
CN|CNLXI|Lanxi
CN|CNLXP|Luxikou Pt
CN|CNLYG|Lianyungang
CN|CNLYP|Liying Pt
CN|CNLZH|Liuzhou
CN|CNLZI|Luzhai
CN|CNLZL|Liusha
CN|CNLZO|Laizhou Pt
CN|CNLZP|Liuzuo Pt
CN|CNMAA|Ma'anshan
CN|CNMAC|Macun
CN|CNMAJ|Majistan/Zhoushan
CN|CNMAW|Mawei Pt
CN|CNMAY|Mayong
CN|CNMBI|Mabian Island
CN|CNMGG|Meigeng
CN|CNMHG|Minxing
CN|CNMIO|Meiao
CN|CNMIY|Miyun
CN|CNMJD|Majiadian
CN|CNMJS|Maji Shan
CN|CNMLG|Maoling
CN|CNMLI|Meilin
CN|CNMOG|Maogang
CN|CNMOH|Mohe
CN|CNMOT|Miaotou
CN|CNMPP|Maoping Pt
CN|CNMSA|Meisha Pt
CN|CNMSG|Meishan Pt
CN|CNMSN|Meishan
CN|CNMSP|Maoshan Pt
CN|CNMTZ|Matouzhen
CN|CNMWN|Mawan Pt
CN|CNMYM|Moupingyangmadao
CN|CNMZU|Muzhou
CN|CNMZW|Meizhouwan
CN|CNNAD|Nandu
CN|CNNAH|Nanhai Pt
CN|CNNAN|Nanao Pt
CN|CNNBG|Ningbo Pt
CN|CNNBO|Ningbo
CN|CNNCA|Nicha
CN|CNNDE|Ningde
CN|CNNDS|Shacheng
CN|CNNEG|Neigang
CN|CNNHN|Wuhan
CN|CNNHS|Sanshan pt
CN|CNNIG|Nanning Pt
CN|CNNIN|Nanning
CN|CNNJG|Nanjing Pt
CN|CNNJI|Nanjing
CN|CNNJK|Nanjiangkou
CN|CNNKL|Niuguling
CN|CNNMI|Ningming
CN|CNNNX|Nanxi
CN|CNNSA|Nansha Pt
CN|CNNSY|Nianshanyapojiao
CN|CNNTG|Nantong
CN|CNNTN|Niutoushan
CN|CNNUD|Nudao
CN|CNNXI|Nanxiang
CN|CNPAJ|Panjin
CN|CNPDG|Pudong/Shanghai
CN|CNPDX|Pudongxinqu Pt
CN|CNPGN|Pingnan
CN|CNPGZ|Pingzhou
CN|CNPHB|Bijia
CN|CNPIL|Pingle
CN|CNPJO|Pojiao
CN|CNPJS|Pizhou
CN|CNPKO|Pikou
CN|CNPLI|Penglai Pt
CN|CNPNT|Pantang
CN|CNPNY|Shiqiao
CN|CNPQA|Puqian
CN|CNPQI|Puqi
CN|CNPSH|Pingsha
CN|CNPTJ|Jinjing
CN|CNPTN|Pingtan
CN|CNPTS|Sanjiangkou
CN|CNPUT|Putian
CN|CNPXI|Puxi
CN|CNPXM|Pingshaxinmatou
CN|CNPYG|Puyang
CN|CNPZE|Pengze
CN|CNPZO|Paizhou
CN|CNQAW|Qianwan
CN|CNQDG|Qingdao Pt
CN|CNQDL|Qindeli
CN|CNQGG|Qingge
CN|CNQGS|Qingshi
CN|CNQGY|Qingyuan
CN|CNQHE|Qinghe
CN|CNQID|Qidong
CN|CNQIG|Qingguji / Shangqiu
CN|CNQIN|Qingdao
CN|CNQJG|Qinjiang
CN|CNQJI|Qingjiang
CN|CNQJO|Qiangjiao
CN|CNQKE|Qike
CN|CNQKU|Qukou
CN|CNQLN|Qinglan Pt
CN|CNQMN|Qimen
CN|CNQNH|Tanmen
CN|CNQSA|Qisha Pt
CN|CNQSE|Qingshuihe/Shenzhen
CN|CNQSN|Qianshan/Zhuhai
CN|CNQUG|Quangang,Quanzhou
CN|CNQXT|Qixingtai
CN|CNQYA|Qingyang
CN|CNQZC|Chongwu
CN|CNQZH|Qinzhou
CN|CNQZL|Quanzhou
CN|CNQZO|Qizhou
CN|CNRAG|Ruichang
CN|CNRCG|Rongcheng, CN
CN|CNRCH|Rongcheng, CN RCH
CN|CNRGA|Rong'an
CN|CNRGC|Rongcheng, CN RGC
CN|CNRIA|Ruian
CN|CNRJG|Rongjiang
CN|CNRJN|Runjiang
CN|CNROH|Raohe
CN|CNROQ|Rongqi Pt
CN|CNRPG|Raoping
CN|CNRSI|Rongshui
CN|CNRSN|Rushankou
CN|CNRUG|Rugao
CN|CNRZH|Rizhao
CN|CNSAA|Sanhua
CN|CNSAJ|Qinzhoushajing
CN|CNSAM|Sanming / Shanming Shi
CN|CNSAN|Shiwan
CN|CNSAP|Shaping
CN|CNSAT|Shadi
CN|CNSAW|Shanwai
CN|CNSBH|Shibahe
CN|CNSBM|Sanbaimen
CN|CNSBN|Suibin
CN|CNSBU|Sanbu Pt
CN|CNSDG|Shuidong Pt
CN|CNSDP|Sandouping
CN|CNSEY|Sheyang
CN|CNSEZ|Shahezi
CN|CNSGH|Shanghai
CN|CNSGJ|Songjiang
CN|CNSGU|Shangyu
CN|CNSHD|Shidao Pt
CN|CNSHG|Shanghai Pt
CN|CNSHH|Shishi
CN|CNSHK|Shekou Pt
CN|CNSHL|Shuolong
CN|CNSHM|Mafang
CN|CNSHO|Shajiao
CN|CNSHP|Qinhuangdao Pt
CN|CNSHQ|Shiqi
CN|CNSHT|Shating
CN|CNSHX|Xinan
CN|CNSIG|Sanjiang
CN|CNSIJ|Shijing
CN|CNSIK|Shuikou
CN|CNSIP|Shiqu Pt
CN|CNSIQ|Saiqi
CN|CNSIU|Shizhu
CN|CNSIZ|Suizhong
CN|CNSJJ|Shijingjiaoxin
CN|CNSJO|Shijitou
CN|CNSJQ|Sanshui
CN|CNSJT|Sijitun
CN|CNSJU|Shijiu Pt
CN|CNSKS|Sikuaishi
CN|CNSLG|Shiliugang
CN|CNSLO|Shilou
CN|CNSMN|Songmen
CN|CNSNA|Sanyang
CN|CNSNH|Shenhu
CN|CNSNN|Suining
CN|CNSNS|Sansha
CN|CNSNW|Shenwan
CN|CNSNZ|Shenzhen
CN|CNSOG|Songgai
CN|CNSON|Songxia Pt
CN|CNSPA|Shapa
CN|CNSPI|Shipai
CN|CNSQN|Shenquan
CN|CNSRG|Sanrong
CN|CNSSG|Shashangang
CN|CNSSN|Shashan
CN|CNSSP|Shuangshui
CN|CNSTB|Shitoubu Pt
CN|CNSTG|Shantou
CN|CNSTI|Shatian
CN|CNSUD|Shunde Pt
CN|CNSUW|Sunwu
CN|CNSWE|Shanwei
CN|CNSWI|Shiwei
CN|CNSXB|Beitan
CN|CNSXJ|Shanshan
CN|CNSYA|Sanya Pt
CN|CNSYC|Shayuchong
CN|CNSYG|Shiyang
CN|CNSYM|Simao
CN|CNSZA|Sanzao
CN|CNSZG|Suzhou Pt
CN|CNSZH|Suzhou
CN|CNSZK|Songzikou
CN|CNSZO|Sanzhou
CN|CNSZP|Shenzhen Pt
CN|CNTAC|Taicang Pt
CN|CNTAP|Taiping
CN|CNTAZ|Taizhou Pt
CN|CNTBS|Tianjinbaoshuiqu
CN|CNTFG|Tuanfeng
CN|CNTGG|Tanggu
CN|CNTGS|Tangshan
CN|CNTID|Tiandong
CN|CNTIS|Taishan
CN|CNTIY|Tianyang
CN|CNTJA|Tangjia
CN|CNTJD|Tuojidao
CN|CNTJG|Taijiang
CN|CNTNC|Lintao
CN|CNTNG|Tianjin Pt
CN|CNTNJ|Tianjin
CN|CNTNO|Tanggou
CN|CNTOH|Tonghe
CN|CNTOJ|Tongjiang
CN|CNTOL|Tongling
CN|CNTOX|Tongxing
CN|CNTOZ|Tongzhao
CN|CNTPK|Taipingkou
CN|CNTPW|Taipingwan
CN|CNTQO|Tuqiao
CN|CNTSG|Gongyi
CN|CNTXG|Tianjin Xingang Pt
CN|CNTXI|Tengxian
CN|CNTXZ|Tongxiang
CN|CNTZE|Tianzhen
CN|CNTZO|Taizhou, CN
CN|CNTZU|Taizhou, CN TZU
CN|CNUBU|Lubu
CN|CNUIA|Hui'an,Quanzhou
CN|CNWAS|Wanshan Pt
CN|CNWAX|Wanxian
CN|CNWAZ|Wanzai
CN|CNWCH|Huangpo
CN|CNWEF|Weifang
CN|CNWEG|Weihai Pt
CN|CNWEH|Weihai Dashuipo Apt
CN|CNWEI|Weihai
CN|CNWGQ|Waigaoqiao Pt
CN|CNWHE|Wuhe
CN|CNWHG|Wuhan Pt
CN|CNWHI|Wuhu
CN|CNWHR|Rushan
CN|CNWHU|Wuchuan
CN|CNWHZ|Zhangjiabu
CN|CNWIG|Waigang
CN|CNWIH|Waihai
CN|CNWIT|Weitou
CN|CNWJG|Wangjiang
CN|CNWJI|Wujin
CN|CNWNZ|Wenzhou
CN|CNWSA|Wusha
CN|CNWSH|Wenshan
CN|CNWSN|Wushan
CN|CNWUC|Wu Chong Kou
CN|CNWUG|Wusong Pt
CN|CNWUK|Wukan
CN|CNWUZ|Wuzhou
CN|CNWXA|Wuxuan
CN|CNWXP|Wuxue Pt
CN|CNWXS|Wuxi
CN|CNWYK|Weiyuankou
CN|CNWYP|Wuyapao
CN|CNWZH|Wanzhou
CN|CNWZO|Wenzhou Pt
CN|CNXAG|Xianguojilugang
CN|CNXAM|Xiamen
CN|CNXAN|Xiang'an, Xiamen
CN|CNXAO|Xiaolan
CN|CNXAS|Xiashan
CN|CNXCE|Xingcheng
CN|CNXCG|Xichong Pt
CN|CNXCI|Xiaochi
CN|CNXCU|Xiaocuo Pt
CN|CNXDI|Xindian
CN|CNXDJ|Xiadaiji
CN|CNXDU|Xindu
CN|CNXEO|Xueao
CN|CNXEX|Xiexu
CN|CNXGA|Xingang, CN
CN|CNXGD|Xingdong
CN|CNXGK|Xiangkou
CN|CNXGZ|Xiangzhou, CN
CN|CNXHH|Hekou
CN|CNXHK|Xinhekou
CN|CNXHO|Xiaohudao
CN|CNXHT|Xilin Hot
CN|CNXIA|Xian
CN|CNXID|Xindi
CN|CNXIH|Xiahai
CN|CNXIJ|Xijiang
CN|CNXIK|Xinkai
CN|CNXIN|Xinhui Pt
CN|CNXIP|Xingang, CN XIP
CN|CNXIT|Xintang Pt
CN|CNXJB|Xiaojiangba
CN|CNXJD|Xuejiadao
CN|CNXLS|Xiliangshan
CN|CNXMG|Xiamen Pt
CN|CNXMH|Haicang, Xiamen
CN|CNXML|Liuwudian
CN|CNXNA|Xinsha
CN|CNXNG|Xianing
CN|CNXNI|Xinxing
CN|CNXOT|Xiaotang
CN|CNXSI|Xiangshui
CN|CNXSP|Shipu
CN|CNXTA|Xiangtan
CN|CNXTI|Xidi
CN|CNXTN|Xiantan
CN|CNXTO|Xitou
CN|CNXTZ|Xuetangzhou
CN|CNXUA|Xiahua
CN|CNXUK|Xunke
CN|CNXUL|Xiulin
CN|CNXUM|Xuanmen
CN|CNXWH|Haian
CN|CNXXY|Xiangyu Terminal/ Xiamen
CN|CNXYG|Xiuyu Pt
CN|CNXYI|Xinying
CN|CNXYN|Xiaying
CN|CNXZI|Xiangzhi
CN|CNXZU|Xiangzhou, CN XZU
CN|CNYAT|Yantai
CN|CNYBG|Yabagou
CN|CNYCA|Yingchuan
CN|CNYCG|Yichang Pt
CN|CNYFU|Yongfu
CN|CNYGD|Yingde
CN|CNYGK|Yangkou
CN|CNYGN|Yongan
CN|CNYGO|Yaogou
CN|CNYGX|Yangxi
CN|CNYHG|Yuecheng
CN|CNYIB|Yibin
CN|CNYIK|Yinkou
CN|CNYIZ|Yizheng
CN|CNYJA|Yanjia
CN|CNYJC|Yangjiachang
CN|CNYJI|Yangjiang
CN|CNYJP|Yaojia Pt
CN|CNYKG|Yangkou Pt
CN|CNYKU|Taokou
CN|CNYLA|Yuelai
CN|CNYLI|Yangli
CN|CNYLO|Yonglong
CN|CNYMD|Yangmadao
CN|CNYNG|Yangzhong
CN|CNYNN|Yongning
CN|CNYPE|Yangpeng
CN|CNYPG|Yangpu Pt
CN|CNYSA|Yangshan, CN
CN|CNYSH|Yuanshi
CN|CNYSN|Yangshan, CN YSN
CN|CNYSO|Yangshuo
CN|CNYTG|Yantai Pt
CN|CNYTI|Yongtai
CN|CNYTN|Yantian Pt
CN|CNYUH|Yuhuan
CN|CNYXS|Yixing
CN|CNYXT|Yangxifengtou
CN|CNYYA|Yueyang
CN|CNYYP|Yuyue Pt
CN|CNYZH|Yangzhou
CN|CNYZU|Yuzhu
CN|CNZAG|Zhanghu
CN|CNZCG|Zhicheng
CN|CNZDO|Zhaodong
CN|CNZEL|Zhelin
CN|CNZGS|Zhangshan
CN|CNZGT|Zhongtang
CN|CNZGW|Zhangwan
CN|CNZHE|Zhenjiang
CN|CNZHG|Zhaogang
CN|CNZHH|Zhuanghe Pt
CN|CNZHI|Zhenhai Pt
CN|CNZHY|Zhaoyuan
CN|CNZIY|Ziyuan Pt
CN|CNZJB|Zhangjiabian
CN|CNZJG|Zhangjiagang
CN|CNZLO|Zhuliao
CN|CNZNG|Zhanjiang Pt
CN|CNZNZ|Naozhou
CN|CNZOS|Zhoushan
CN|CNZPG|zhengpugang Pt
CN|CNZPI|Zhaoping
CN|CNZPK|Zhapoyouku
CN|CNZPO|Zhapo
CN|CNZPU|Zhapu Pt
CN|CNZQG|Zhaoqing
CN|CNZQJ|Zhouqujia
CN|CNZSM|Shima
CN|CNZSN|Zhongshan, CN
CN|CNZUH|Zhuhai
CN|CNZUS|Zhushan
CN|CNZUY|Zhuyang
CN|CNZXI|Zhexiang
CN|CNZXN|Zhongxian
CN|CNZXZ|Xiazhai
CN|CNZYG|Zongyang
CN|CNZYO|Zhuangyuanao
CN|CNZZG|Zhouzhuang
CN|CNZZU|Zhangzhou
CO|COACM|Arica, CO
CO|COBAL|Balboa, CO
CO|COBAQ|Barranquilla
CO|COBUN|Buenaventura
CO|COCNR|Contecar
CO|COCOV|Covenas Offshore Terminal
CO|COCRC|Cartago
CO|COCTG|Cartagena, CO
CO|COEBQ|El Bosque
CO|COEJA|Barrancabermeja
CO|COENV|Envigado
CO|COLET|Leticia
CO|COMAM|Mamonal
CO|COMAU|Manaure
CO|COMIN|Mingueo
CO|COPBE|Puerto Berrio
CO|COPBO|Puerto Bolivar, CO
CO|COPCR|Puerto Carreno
CO|COPNM|Puerto Limon, CO
CO|COPOC|Pozos Colorados
CO|COPSB|Simon Bolivar
CO|COPUC|Puerto Colombia
CO|COPUL|Puerto Limon, CO PUL
CO|COPUU|Puerto Asis
CO|COPYA|Puerto Boyaca
CO|CORCH|Riohacha
CO|CORCO|Rio Cordoba
CO|COSMR|Santa Marta
CO|COSPC|Sociedad Portuaria Regional Cartagena
CO|COTCO|Tumaco
CO|COTLU|Tolu
CO|COTRB|Turbo
CO|COYMB|Yumbo
CR|CRABG|Abangares
CR|CRBAT|Batan
CR|CRCAB|Cabo Blanco, CR
CR|CRCAI|Caimital
CR|CRCAL|Caldera, CR
CR|CRCDN|Neily
CR|CRCIR|Ciruelas
CR|CRCOM|Chomes
CR|CRCRR|Curridabat
CR|CRCTC|Moravia, CR
CR|CRCUT|Cutris
CR|CRCYL|Coyol
CR|CRFIL|Filadelfia
CR|CRFPN|Fraijanes
CR|CRGDA|Guardia
CR|CRGDP|Golfo de Papagayo
CR|CRGLF|Golfito
CR|CRGUA|Guatuso
CR|CRHSA|Horluetas/Sarapiqui
CR|CRJIC|Jicaral
CR|CRLAF|La Fortuna
CR|CRLIO|Puerto Limon, CR
CR|CRMAT|Matina
CR|CRMOB|Moin
CR|CRMTZ|San Marcos de Tarrazu
CR|CRMUE|Muelle de San Carlos
CR|CRNAN|Nandayure
CR|CRNAR|Naranjo
CR|CRORO|Orotina
CR|CRPAN|Palmar Norte
CR|CRPAR|Parrita
CR|CRPAS|Puntarenas
CR|CRPEN|Penshurst
CR|CRPIT|Pital
CR|CRPMN|Puerto Moin
CR|CRPOA|Poas
CR|CRPTC|Puerto Caldera
CR|CRPUM|Punta Morales
CR|CRQGG|Quebrada Grande
CR|CRRCD|Rio Cuarto
CR|CRRIO|Rio Frio
CR|CRRJI|Rio Jimenez
CR|CRROX|Roxana
CR|CRSAM|Samara, CR
CR|CRSAN|San Ignacio de Acosta
CR|CRSIX|Sixaola/Talamanca
CR|CRSJO|San Jose, CR
CR|CRSMP|Santa Maria/Pocosol
CR|CRSPI|Sarapiqui
CR|CRSRG|San Rafael Guatuso
CR|CRSRI|Sarchi
CR|CRSRP|Santa Rosa/Pocosol
CR|CRSSP|San Pedro de Poas
CR|CRTIG|La Tigra
CR|CRTRE|Tres Rios
CR|CRTUA|Turrubares
CR|CRVDT|Puerto Viejo
CR|CRXQP|Quepos (Puerto Quepos)
CR|CRZAR|Zarcero / Naranjo
CU|CUBAN|Banes
CU|CUBCA|Baracoa
CU|CUBHO|Bahia Honda
CU|CUBOG|Boca Grande, CU
CU|CUBUF|Bufadero
CU|CUCAB|Cabanas
CU|CUCAI|Caibarien
CU|CUCAR|Cardenas
CU|CUCAS|Casilda
CU|CUCEI|Ceiba Hueca
CU|CUCFG|Cienfuegos
CU|CUCMW|Camaguey
CU|CUGER|Nueva Gerona
CU|CUGIB|Gibara
CU|CUGUB|Guantanamo Bay
CU|CUGYB|Guayabal
CU|CUHAV|La Habana
CU|CUICR|Nicaro
CU|CUIDS|Isabela de Sagua
CU|CUJUC|Jucaro
CU|CUMAR|Mariel
CU|CUMEL|Media Luna
CU|CUMNT|Puerto Manati
CU|CUMZO|Manzanillo, CU
CU|CUNIQ|Niquero
CU|CUNVT|Nuevitas
CU|CUPAL|Palo Alto
CU|CUPAS|Puerto de Pastelillo
CU|CUPPA|Puerto Padre
CU|CUPTA|Puerto Tarafa
CU|CUQCO|Colon, CU
CU|CUQMA|Matanzas, CU
CU|CURSL|Sagua la Grande
CU|CUSCS|Santa Cruz del Sur
CU|CUSCU|Santiago de Cuba
CU|CUSDT|Sagua de Tanamo
CU|CUSNU|Santa Clara, CU
CU|CUTDZ|Tunas de Zaza
CU|CUVIT|Puerto da Vita
CV|CVGRA|Porto Grande
CV|CVMIN|Mindelo
CV|CVRAI|Praia
CV|CVVXE|Sao Vicente
CW|CWBUB|Bullenbaai
CW|CWCRB|Caracas Baai
CW|CWCUR|Curacao
CW|CWFUI|Fuikbaai
CW|CWSMB|Sint Michielsbaai
CW|CWWIL|Willemstad
CX|CXFFC|Flying Fish Cove
CY|CYAKT|Akrotiri
CY|CYANM|Ayia Napa
CY|CYDHK|Dhekelia
CY|CYFMG|Famagusta
CY|CYKAR|Karavostasi
CY|CYKYR|Kyrenia
CY|CYLAT|Latchi
CY|CYLCA|Larnaca
CY|CYLMS|Limassol
CY|CYMOI|Moni
CY|CYNIC|Nicosia
CY|CYPFO|Paphos
CY|CYVAS|Vasilikos
CY|CYZYY|Zyyi
CZ|CZBAR|Bartosovice
CZ|CZBBC|Babice
CZ|CZBBE|Dolni Berkovice
CZ|CZBDC|Bohdalice
CZ|CZBLN|Bilina
CZ|CZBOL|Bolatice
CZ|CZBRA|Stribrna Skalice
CZ|CZBTC|Boretice
CZ|CZBUB|Bubovice
CZ|CZBYS|Bysice
CZ|CZC7V|Cervena Voda
CZ|CZCCN|Chocen
CZ|CZCEP|Cepi
CZ|CZCEV|Ceska Ves
CZ|CZCHU|Chudobin
CZ|CZCHZ|Chrustenice
CZ|CZCRS|Smilovice
CZ|CZCUL|Chrastava
CZ|CZDCB|Decin
CZ|CZDDD|Dobroviz
CZ|CZDEK|Hradek
CZ|CZDIS|Divisov, CZ
CZ|CZDIV|Divisov, CZ DIV
CZ|CZDKV|Drzkov
CZ|CZDOB|Dolni Benesov
CZ|CZDOH|Destne v Orlickych Horach
CZ|CZDOL|Dolni Lhota
CZ|CZDRN|Drnholec
CZ|CZDRO|Dobromerice
CZ|CZDRS|Dobris
CZ|CZG44|Chvalatice
CZ|CZHLP|Hlubocepy
CZ|CZHLU|Hluk
CZ|CZHOT|Hostomice
CZ|CZHRN|Hradesin
CZ|CZHRU|Hrusky/Breclav
CZ|CZHSA|Hrensko
CZ|CZHST|Hostinne
CZ|CZHTV|Horni Tresnovec
CZ|CZJAB|Jablonne nad Orlici
CZ|CZJEN|Jencice
CZ|CZJIE|Jevisovice
CZ|CZJK6|Sakvice
CZ|CZKAD|Kadan
CZ|CZKKA|Kyselka
CZ|CZKNV|Kralupy nad Vltavou
CZ|CZKOQ|Kosor
CZ|CZKOR|Korycany
CZ|CZKRB|Dobruska
CZ|CZKSL|Kostelec nad Labem
CZ|CZKUV|Karolinka
CZ|CZLBC|Lubenec
CZ|CZLCC|Lulec
CZ|CZLEC|Lechovice
CZ|CZLOB|Lobodice
CZ|CZLOD|Lodenice
CZ|CZLOE|Letovice
CZ|CZLUK|Lochovice
CZ|CZMCE|Cimelice
CZ|CZMIB|Milotice nad Becvou
CZ|CZMNV|Michnov
CZ|CZMOR|Moravicany
CZ|CZMRA|Moravsky Pisek
CZ|CZMYT|Myto/Cesky Krumlov
CZ|CZNEH|Nehvizdy
CZ|CZNET|Netolice
CZ|CZNKN|Sedlec
CZ|CZNRT|Neratovice
CZ|CZNVV|Novy Vestec
CZ|CZOCX|Opocno
CZ|CZODO|Odolena Voda
CZ|CZOSI|Osice
CZ|CZOVK|Smrzovka
CZ|CZOVV|Novy Knin
CZ|CZPAO|Osik
CZ|CZPAU|Plana u Marianskych Lazni
CZ|CZPNA|Polna
CZ|CZPNJ|Police nad Metuji
CZ|CZPOP|Popuvky
CZ|CZRAJ|Rajhrad
CZ|CZRAU|Radonice, CZ
CZ|CZRDN|Radonice, CZ RDN
CZ|CZRNH|Kralice na Hane
CZ|CZSDO|Sviadnov
CZ|CZSEM|Semcice
CZ|CZSK5|Dolni Jircany
CZ|CZSKJ|Dehtary
CZ|CZSMO|Smichov
CZ|CZSPC|Stary Plzenec
CZ|CZSTA|Slatina
CZ|CZSTE|Stechovice
CZ|CZSTT|Steti
CZ|CZTIS|Tisnov
CZ|CZTNN|Blatna
CZ|CZTOM|Touzim
CZ|CZTUC|Tuchomerice
CZ|CZTVA|Tanvald
CZ|CZULN|Usti nad Labem
CZ|CZVAA|Veverska Bityska
CZ|CZVES|Velika Ves
CZ|CZVKA|Trnavka
CZ|CZVRY|Volary
CZ|CZXUY|Prague-Vinohrady
CZ|CZXXX|RIS Inland waterways, CZ
CZ|CZZLY|Kvasice
DE|DE23A|Leinatal
DE|DE2RO|Rodersheim
DE|DE3L4|Hoppegarten
DE|DE64Z|Niendorf Ostsee
DE|DE69S|Wittdun
DE|DE6NK|Langsur
DE|DE73A|Langballig
DE|DEAAD|Landkreis Ammerland
DE|DEAAH|Aachen
DE|DEABF|Abbenfleth
DE|DEABH|Abbehausen
DE|DEABL|Abbesbuttel
DE|DEABO|Alt Bork
DE|DEABR|Abenberg
DE|DEADT|Weinstadt
DE|DEAEB|Babelsberg, DE
DE|DEAGB|Augsburg
DE|DEAGE|Wangerooge
DE|DEAHC|Ahlbeck
DE|DEAHH|Walderbach
DE|DEAHO|Ahlhorn
DE|DEAHU|Am Hund
DE|DEAIT|Aitrach
DE|DEALF|Alfeld/Leine
DE|DEALT|Altena
DE|DEAMB|Amberg
DE|DEAML|Amelsburen
DE|DEAMR|Achmer
DE|DEAND|Andernach
DE|DEANE|Wanne-Eickel
DE|DEANK|Anklam
DE|DEANR|Altenbruch Reede
DE|DEAPE|Apen
DE|DEAPN|Apensen
DE|DEAQ2|Pforring
DE|DEAQF|Alf
DE|DEARL|Ammerland
DE|DEARN|Arnsberg
DE|DEASC|Aschaffenburg
DE|DEASE|Arendsee
DE|DEASR|Babelsberg, DE ASR
DE|DEASS|Assel
DE|DEATL|Altenlingen
DE|DEAUG|Augustfehn
DE|DEAUL|Aulendorf
DE|DEAUO|Audorf
DE|DEAUR|Aurich
DE|DEAWI|Zwiefalten
DE|DEAWR|Achterwehr
DE|DEAXB|Alsleben
DE|DEB85|Schwindegg
DE|DEBAM|Bamberg
DE|DEBAS|Basbeck
DE|DEBBG|Brandenburg
DE|DEBBH|Barth
DE|DEBBI|Bietigheim-Bissingen
DE|DEBBV|Bad Bevensen
DE|DEBCO|Bockholdt
DE|DEBCT|Borschutz
DE|DEBCW|Brachwitz
DE|DEBDA|Brodenbach
DE|DEBDF|Bendorf/Rhein
DE|DEBDS|Bad Schandau
DE|DEBEI|Beidenfleth
DE|DEBEK|Bernkastel-Kues
DE|DEBEN|Bensersiel
DE|DEBER|Berlin, DE
DE|DEBES|Bad Essen
DE|DEBEU|Bullenhausen
DE|DEBEV|Beverungen
DE|DEBEZ|Bahlingen
DE|DEBFF|Boffzen
DE|DEBFH|Bad Friedrichshall
DE|DEBFL|Borsfleth
DE|DEBGL|Bergisch Gladbach
DE|DEBGO|Bad Godesberg
DE|DEBHE|Bad Hersfeld
DE|DEBIN|Bingen am Rhein
DE|DEBIW|Bindow
DE|DEBKE|Brake
DE|DEBKF|Biedenkopf
DE|DEBKW|Beeskow
DE|DEBLD|Burglengenfeld
DE|DEBLM|Blumenthal/Bremen
DE|DEBMK|Borkum
DE|DEBMN|Bermatingen
DE|DEBMO|Borgemoor
DE|DEBMR|Baltrum
DE|DEBMV|Bremervorde
DE|DEBNK|Brink
DE|DEBOC|Bockhorst
DE|DEBOE|Boblingen
DE|DEBOF|Berndshof
DE|DEBOI|Boizenburg
DE|DEBOK|Bokel
DE|DEBON|Bonn
DE|DEBOT|Bottrop
DE|DEBOY|Bad Oeynhausen
DE|DEBQ2|Birklar
DE|DEBRA|Bramel
DE|DEBRB|Brunsbuttel
DE|DEBRE|Bremen
DE|DEBRG|Burg/Dithmarschen
DE|DEBRI|Brilon
DE|DEBRK|Barnkrug
DE|DEBRM|Bramsche
DE|DEBRN|Bornsen
DE|DEBRO|Brohl-Lutzing
DE|DEBRT|Breitenberg
DE|DEBRV|Bremerhaven
DE|DEBSA|Bad Sackingen
DE|DEBSH|Breisach
DE|DEBSI|Bubsheim
DE|DEBSK|Burgstaaken/Fehmarn
DE|DEBTA|Bortfeld
DE|DEBTC|Bodenteich
DE|DEBTF|Brahlstorf
DE|DEBTI|Bertingen
DE|DEBUL|Buhl
DE|DEBUM|Busum
DE|DEBUT|Butjadingen
DE|DEBUX|Buxtehude
DE|DEBUZ|Butzfleth
DE|DEBWE|Braunschweig
DE|DEBWJ|Niebelsbach
DE|DEBWQ|Birkweiler
DE|DEBXB|Boxberg
DE|DEBYT|Borgstedt
DE|DEBYW|Weissenbrunn
DE|DEBZQ|Burgstadt
DE|DEBZR|Binz
DE|DEBZS|Beddingen
DE|DECAR|Carolinensiel
DE|DECCC|Leimbach
DE|DECGN|Koln
DE|DECH5|Niederkaina
DE|DECHI|Chiemsee
DE|DECHL|Schulau
DE|DECKH|Blankenheim
DE|DECKK|Bockenem
DE|DECKL|Kiel Canal
DE|DECOC|Cochem
DE|DECPZ|Copitz
DE|DECRL|Castrop-Rauxel
DE|DECRR|Crossen an der Elster
DE|DECUM|Cumlosen
DE|DECUX|Cuxhaven
DE|DECWN|Schwaan
DE|DECYN|Castell
DE|DEDAD|Daaden
DE|DEDAG|Dagebull
DE|DEDAN|Dangast
DE|DEDAP|Damp
DE|DEDAT|Datteln
DE|DEDCH|Bacharach
DE|DEDDD|Letmathe
DE|DEDE3|Dombuhl
DE|DEDE8|Laubenheim
DE|DEDEB|Deuben
DE|DEDEE|Senden
DE|DEDEG|Deggendorf
DE|DEDEO|Oberthal
DE|DEDEU|Dernau
DE|DEDFN|Dettighofen
DE|DEDFX|Niederdollendorf
DE|DEDGA|Deggenau
DE|DEDHM|Diersheim
DE|DEDIA|Dierhagen
DE|DEDIN|Dinslaken
DE|DEDIT|Ditzum
DE|DEDMG|Dormagen
DE|DEDMN|Demmin
DE|DEDNR|Derenburg
DE|DEDNT|Dorenthe
DE|DEDOB|Dornbusch
DE|DEDON|Dorsten
DE|DEDOW|Donauworth
DE|DEDR5|Drebber
DE|DEDRA|Dranske
DE|DEDRO|Drochtersen
DE|DEDRP|Dorpen
DE|DEDRS|Dresden
DE|DEDSB|Diesbar
DE|DEDSC|Dinkelscherben
DE|DEDSU|Dersum
DE|DEDT8|Dittersdorf
DE|DEDTM|Dortmund
DE|DEDUI|Duisburg
DE|DEDUL|Dusslingen
DE|DEDUS|Dusseldorf
DE|DEDVE|Dorverden
DE|DEDWD|Dannenwalde
DE|DEDYK|Dyckhausen
DE|DEEAM|Erlenbach am Main
DE|DEEAU|Erlau
DE|DEEAX|Effeldorf
DE|DEEBB|Eberbach
DE|DEEBI|Ehrenbreitstein
DE|DEECK|Eckernforde
DE|DEEDD|Eiderdeich
DE|DEEDI|Edingen
DE|DEEEM|Leimersheim
DE|DEEFE|Grafenhainichen
DE|DEEGC|Eching/Landshut
DE|DEEGJ|Eggermuhlen
DE|DEEGL|Eggenstein-Leopoldshafen
DE|DEEHI|Ehingen
DE|DEEHM|Senheim
DE|DEEHS|Eisenhuttenstadt
DE|DEELB|Ellerbek
DE|DEELF|Elsenfeld
DE|DEELG|Belgern
DE|DEELM|Elmshorn
DE|DEELS|Elsfleth
DE|DEEM4|Emersacker
DE|DEEME|Emden
DE|DEEMM|Emmerich
DE|DEEOM|Eggolsheim
DE|DEERA|Watzerath
DE|DEERX|Biere
DE|DEERY|Ering
DE|DEESF|Estorf/Weser
DE|DEESS|Essen
DE|DEESU|Emmelsum
DE|DEETN|Elten
DE|DEETY|Ettal
DE|DEEUT|Eutin
DE|DEEZH|Elzach
DE|DEEZN|Lenzen
DE|DEFBR|Falkenberg, DE
DE|DEFDH|Friedrichshafen
DE|DEFER|Neu-Kupfer
DE|DEFES|Freistett
DE|DEFFO|Frankfurt/Oder
DE|DEFHE|Frielendorf
DE|DEFHL|Friedrichsfeld
DE|DEFHM|Fellheim
DE|DEFLF|Flensburg
DE|DEFNW|Fritzdorf
DE|DEFRA|Frankfurt am Main
DE|DEFRE|Fresenburg
DE|DEFRI|Friedrichstadt
DE|DEFRR|Frauenau
DE|DEFSH|Framersheim
DE|DEFWH|Friedrich-Wilhelmshutte
DE|DEFYE|Friesoythe
DE|DEGAO|Gau Odernheim
DE|DEGBX|Barbing
DE|DEGDO|Godorf
DE|DEGDZ|Gudderath
DE|DEGEK|Gelsenkirchen
DE|DEGEL|Gelting
DE|DEGEM|Gemunden
DE|DEGER|Germersheim
DE|DEGEV|Geversdorf
DE|DEGFD|Gersfeld
DE|DEGFF|Grafschaft
DE|DEGHM|Gernsheim
DE|DEGHZ|Gersheim
DE|DEGIG|Ginsheim-Gustavsburg
DE|DEGIT|Gittelde
DE|DEGJ9|Mengkofen
DE|DEGKG|Gross Krotzenburg
DE|DEGKR|Goldkronach
DE|DEGL3|Muglitztal
DE|DEGLK|Glucksburg
DE|DEGLU|Gluckstadt
DE|DEGMN|Grimmen
DE|DEGMR|Grimberg
DE|DEGMV|Graal-Muritz
DE|DEGNL|Gelbensande
DE|DEGNP|Ginepp
DE|DEGNR|Grau Rheindorf
DE|DEGNU|Gronau
DE|DEGNX|Gutenberg
DE|DEGO4|Gossenheim
DE|DEGPR|Groppenbruch
DE|DEGRD|Greifswald
DE|DEGRE|Greetsiel
DE|DEGRO|Grossenbrode
DE|DEGS5|Gilserberg
DE|DEGSA|Grosslehna
DE|DEGSI|Grossensiel
DE|DEGST|Geeste
DE|DEGTR|Gohlis
DE|DEGUE|Gusen
DE|DEGUG|Gunzburg
DE|DEGUZ|Urmitz
DE|DEGXG|Gager
DE|DEGXN|Gimmeldingen
DE|DEGXR|Grode
DE|DEGXS|Gaussig
DE|DEGYM|Mainzlar
DE|DEGZG|Grosszerlang
DE|DEHAF|Hafenlohr
DE|DEHAJ|Hannover
DE|DEHAM|Hamburg
DE|DEHAN|Hameln
DE|DEHAO|Hasloch
DE|DEHAS|Hassfurt
DE|DEHAU|Hanau
DE|DEHBO|Homberg
DE|DEHBR|Herbrum
DE|DEHBU|Harburg
DE|DEHCS|Hochst/Frankfurt am Main
DE|DEHD8|Hitdorf
DE|DEHDI|Hiddingsel
DE|DEHE5|Heimersheim
DE|DEHED|Heikendorf
DE|DEHEE|Herne
DE|DEHEI|Heidelberg
DE|DEHEN|Heilbronn
DE|DEHGE|Hooge
DE|DEHGL|Helgoland
DE|DEHGZ|Hergatz
DE|DEHH7|Hauneck
DE|DEHHF|Heiligenhafen
DE|DEHHL|Hehlen
DE|DEHHO|Grosseichholzheim
DE|DEHHS|Hohenhorn
DE|DEHHV|Altenwerder
DE|DEHIE|Hille
DE|DEHJK|Roschbach
DE|DEHLH|Haldensleben
DE|DEHLN|Hollenstedt
DE|DEHLO|Haseldorf
DE|DEHLP|Hiltrup
DE|DEHME|Hattenheim
DE|DEHML|Helmlingen
DE|DEHMM|Hamm
DE|DEHMO|Hemmoor
DE|DEHNF|Hennigsdorf
DE|DEHO4|Hochstadt
DE|DEHOB|Horb
DE|DEHOD|Hochdonn
DE|DEHOJ|Hohenhameln
DE|DEHOO|Hooksiel
DE|DEHOS|Horumersiel
DE|DEHOX|Hoxter
DE|DEHPE|Hoopte
DE|DEHRB|Horneburg
DE|DEHRC|Heinrichsberg
DE|DEHRE|Hirzenhain
DE|DEHRM|Hornum/Sylt
DE|DEHRN|Haren/Ems
DE|DEHRO|Hubertushohe
DE|DEHRT|Herten
DE|DEHRX|Hallig
DE|DEHSA|Hohensaaten
DE|DEHSB|Horselberg
DE|DEHSI|Heidesheim
DE|DEHSJ|Steinhorst
DE|DEHSU|Hundsmuhlen
DE|DEHSX|Harlesiel
DE|DEHTJ|Hamburg-Mitte
DE|DEHTU|Holtenau
DE|DEHUB|Berggiesshubel
DE|DEHUS|Husum, DE
DE|DEHUX|Hunsborn
DE|DEHZN|Holzminden
DE|DEHZZ|Huttingen
DE|DEIAM|Amrum
DE|DEIEN|Biene
DE|DEIEW|Schwielowsee
DE|DEIGH|Igersheim
DE|DEIHL|Ihlow
DE|DEILE|Albersweiler
DE|DEILH|Lich
DE|DEING|Ingolstadt
DE|DEINM|Ingelheim
DE|DEISP|Ispringen
DE|DEISU|Issum
DE|DEITH|Grieth
DE|DEITN|Weitnau
DE|DEITZ|Itzehoe
DE|DEIWN|Weinbergen
DE|DEJEM|Jemgum
DE|DEJIV|Kettenheim
DE|DEJSN|Jossen
DE|DEJTN|Jettingen
DE|DEJUI|Juist
DE|DEJUY|Hohenau
DE|DEKAE|Karlsruhe
DE|DEKAM|Kahl am Main
DE|DEKAP|Kappeln
DE|DEKAR|Karnin
DE|DEKB6|Kosbach
DE|DEKBN|Karben
DE|DEKBR|Kinderbeuern
DE|DEKCO|Kirchmoser
DE|DEKDT|Kallstadt
DE|DEKEB|Kelsterbach
DE|DEKEH|Kehl
DE|DEKEL|Kiel
DE|DEKEM|Kelheim
DE|DEKEZ|Kellmunz
DE|DEKFT|Segnitz
DE|DEKGM|Konigsmoor
DE|DEKGU|Kriegenbrunn
DE|DEKHN|Kellinghusen
DE|DEKHO|Kochendorf
DE|DEKHU|Karthaus
DE|DEKIE|Kustrin-Kietz
DE|DEKIT|Kitzingen
DE|DEKKU|Kunkemuhle
DE|DEKLS|Kesselstadt
DE|DEKLX|Klusserath
DE|DEKMT|Kaimt
DE|DEKNT|Kreinitz
DE|DEKOB|Koblenz am Rhein
DE|DEKOF|Kolenfeld
DE|DEKOL|Kollmar
DE|DEKON|Konstanz
DE|DEKOW|Konigswinter
DE|DEKPE|Kampe
DE|DEKPF|Kipfenberg
DE|DEKR9|Kronskamp
DE|DEKRA|Krautsand
DE|DEKRE|Krefeld
DE|DEKRV|Krov
DE|DEKTN|Kosten
DE|DEKUP|Kuppenheim
DE|DEKUT|Kurten
DE|DEKVG|Kovenig
DE|DEKWH|Konigs Wusterhausen
DE|DEKZB|Kranzberg
DE|DELAB|Laboe
DE|DELAD|Landau in der Pfalz
DE|DELAE|Lagerdorf
DE|DELAM|Lampertheim
DE|DELAT|Lathen
DE|DELAW|Langewiesen
DE|DELBC|Lubeck
DE|DELBM|Lubmin
DE|DELCW|Loschwitz
DE|DELDH|Landshut
DE|DELDM|Langendamm
DE|DELEE|Leer
DE|DELER|Elster
DE|DELEV|Leverkusen
DE|DELEW|Lemwerder
DE|DELGB|Langenbach
DE|DELGO|Langeoog
DE|DELGX|Ludwigshohe
DE|DELHD|Lahde
DE|DELIA|Leina
DE|DELIB|Liebenau
DE|DELIG|Lingen
DE|DELIN|Lintelermarsch
DE|DELIS|List/Sylt
DE|DELIU|Lindau
DE|DELIZ|Leissnitz
DE|DELKI|Lankwitz
DE|DELLI|Gallin
DE|DELLS|Lulsdorf
DE|DELNH|Lohnerheide
DE|DELNU|Lauenburg/Elbe
DE|DELON|Longuich
DE|DELOW|Lunow
DE|DELPH|Leipheim
DE|DELPQ|Liepgarten
DE|DELRC|Lembruch
DE|DELRN|Linz am Rhein
DE|DELS4|Laussig
DE|DELSA|Lassan
DE|DELSH|Limeshain
DE|DELSR|Lieser
DE|DELSU|Ludwigsau
DE|DELT9|Lutgenrode
DE|DELTF|Lichterfelde
DE|DELUH|Ludwigshafen
DE|DELYY|Bullay
DE|DELZ6|Dolzig
DE|DELZG|Wolzig
DE|DEM5B|Munchsdorf
DE|DEMAG|Magdeburg
DE|DEMAI|Mainz
DE|DEMAM|Malente
DE|DEMAO|Maasholm
DE|DEMDI|Meiderich
DE|DEME8|Meineweh
DE|DEMEI|Meissen
DE|DEMEL|Meldorf
DE|DEMEM|Memmert
DE|DEMFL|Malsfeld
DE|DEMGW|Mogglingen
DE|DEMHA|Schmedehausen
DE|DEMHG|Mannheim
DE|DEMHM|Monheim, DE
DE|DEMHR|Mehring
DE|DEMIB|Misburg
DE|DEMID|Minden
DE|DEMIL|Miltenberg
DE|DEMIM|Meisenheim
DE|DEMIN|Minsen
DE|DEMLO|Marlow
DE|DEMMF|Mammendorf
DE|DEMMI|Mamming
DE|DEMMM|Mommenheim
DE|DEMMO|Mulheim
DE|DEMNF|Mondorf
DE|DEMNM|Minheim
DE|DEMNQ|Munster-Sarmsheim
DE|DEMOE|Molln
DE|DEMOZ|Motzen
DE|DEMRM|Marcardsmoor
DE|DEMRS|Mariensiel
DE|DEMRU|Mehrum
DE|DEMRY|Marktsteft
DE|DEMSB|Mittelsburen
DE|DEMSH|Mescherin
DE|DEMSK|Martinskirchen
DE|DEMSR|Munster, DE
DE|DEMTD|Marktrodach
DE|DEMUH|Mulheim an der Ruhr
DE|DEMUK|Mukran
DE|DEMUN|Munster, DE MUN
DE|DEMV5|Ferdinandshof
DE|DEMVD|Dassow
DE|DEMWF|Mittelherwigsdorf
DE|DEMWW|Monchweiler
DE|DEMXA|Maxau
DE|DEMXB|Muhlberg
DE|DEMXM|Maximiliansau
DE|DEMZE|Mellensee
DE|DENBD|Neunkirchen am Brand
DE|DENCA|Neuscharrel
DE|DENCZ|Nieschutz
DE|DENDQ|Dreisbach
DE|DENED|Neuwied
DE|DENEF|Neufeld
DE|DENEH|Neuhaus an der Oste
DE|DENEL|Neuland/Elbe
DE|DENES|Nessmersiel
DE|DENFE|Neef
DE|DENGH|Niederneuching
DE|DENGL|Neustadt-Glewe
DE|DENHA|Nordenham
DE|DENHE|Nordheim
DE|DENHL|Niehl/Koln
DE|DENHN|Nordhorn
DE|DENHO|Neustadt in Holstein
DE|DENHS|Neuharlingersiel
DE|DENIE|Nienburg
DE|DENIH|Hasbergen
DE|DENMN|Neumagen-Dhron
DE|DENN4|Neuleiningen
DE|DENNH|Neuendorf-Hiddensee
DE|DENNP|Kenn
DE|DENO9|Nobdenitz
DE|DENOD|Norden
DE|DENOE|Norddeich
DE|DENOR|Nordstrand
DE|DENRD|Norderney
DE|DENSC|Neuenschleuse
DE|DENSE|Neuessen
DE|DENSS|Neuss
DE|DENST|Neckarsteinach
DE|DENSV|Neumarkt-Sankt Veit
DE|DENSY|Nersingen
DE|DENTA|Neckartailfingen
DE|DENUE|Nurnberg
DE|DENWC|Kirchhellen
DE|DENZE|Neckarzimmern
DE|DENZM|Nahmitz
DE|DEOAB|Ober-Abtsteinach
DE|DEOAN|Oberhausen an der Nahe
DE|DEOBE|Oberhausen
DE|DEOEE|Oberwesel
DE|DEOEX|Obereiderhafen
DE|DEOFF|Offenbach
DE|DEOGO|Ostseebad Goehren
DE|DEOHE|Rothensee
DE|DEOHL|Wohlenberg
DE|DEOIN|Blossin
DE|DEOKE|Schonebeck
DE|DEOKG|Ostseebad Kuhlungsborn
DE|DEOKY|Oberkotzau
DE|DEOLB|Oldenbuttel
DE|DEOLD|Oldendorf
DE|DEOLK|Wolkenstein
DE|DEOLM|Ober-Olm
DE|DEOLO|Oldenburg
DE|DEOLP|Olpenitz
DE|DEOLU|Oldersum
DE|DEONG|Longen
DE|DEOPP|Oppenheim
DE|DEORM|Ober-Morlen
DE|DEORS|Orsoy
DE|DEORT|Orth/Fehmarn
DE|DEOSB|Ossenberg
DE|DEOSL|Osloss
DE|DEOSN|Osnabruck
DE|DEOSR|Ostermoor
DE|DEOSW|Oestrich-Winkel
DE|DEOTK|Oortkaten
DE|DEOTT|Otterndorf
DE|DEOWH|Hohenwarthe
DE|DEOWT|Oberwinter
DE|DEPAH|Pahlhude
DE|DEPAP|Papenburg
DE|DEPAS|Passau
DE|DEPCE|Pruchten
DE|DEPEF|Peenemunde
DE|DEPEI|Peine
DE|DEPEL|Pellworm
DE|DEPEN|Pente
DE|DEPFR|Pfronten
DE|DEPIN|Pinneberg
DE|DEPJQ|Nusplingen
DE|DEPKU|Putzkau
DE|DEPLL|Pollhagen
DE|DEPLS|Pliezhausen
DE|DEPOT|Potsdam
DE|DEPPT|Piesport
DE|DEPRA|Pirna
DE|DEPRC|Perrich
DE|DEPRN|Prettin
DE|DEPRW|Prerow
DE|DEPRY|Parey
DE|DEPSA|Plessa
DE|DEPSB|Piesberger
DE|DEPSH|Sankt Peter-Ording
DE|DEPSR|Piesteritz
DE|DEPSW|Petershagen/Weser
DE|DEPTD|Petersdorf
DE|DEPTN|Parkentin
DE|DEPUT|Puttgarden
DE|DEPYK|Spyck
DE|DEPZI|Pautzfeld
DE|DERAD|Radolfzell
DE|DERAR|Ruhstorf an der Rott
DE|DERBF|Rotenburg an der Fulda
DE|DERBI|Grambin
DE|DERBK|Riesenbeck
DE|DERCI|Rechlin
DE|DERCK|Recke
DE|DERDL|Riedlhutte
DE|DERDT|Rot an der Rot
DE|DERDU|Radeburg
DE|DERDW|Rudow
DE|DERE5|Rech, DE
DE|DEREE|Reepsholt
DE|DEREG|Regensburg
DE|DEREM|Remagen
DE|DEREN|Rendsburg
DE|DERET|Rethem
DE|DERFI|Reichenbach an der Fils
DE|DERFT|Kirschfurt
DE|DERHB|Rheinberg
DE|DERHE|Rheine
DE|DERHL|Rheinbrohl
DE|DERHX|Bad Durrheim
DE|DERIC|Werrich
DE|DERIK|Rieneck
DE|DERIZ|Britz
DE|DERKQ|Dornach
DE|DERLB|Grauelsbaum
DE|DERLZ|Bralitz
DE|DERNT|Runthe
DE|DEROS|Rosenheim
DE|DERP7|Flemlingen
DE|DERPD|Derschen
DE|DERPL|Lonsheim
DE|DERRE|Rerik
DE|DERRG|Rheinsberg
DE|DERRP|Weisenheim am Sand
DE|DERRT|Thornich
DE|DERSK|Rostock
DE|DERTJ|Reichartshausen
DE|DERU7|Rudesheim
DE|DERUB|Rusbend
DE|DERUE|Rudesheim am Rhein
DE|DERUM|Russelsheim
DE|DERZB|Rettenbach / Gunzburg
DE|DERZE|Wriezen
DE|DES3B|Schechingen
DE|DESA3|Seebad Ahlbeck
DE|DESAA|Saarlouis
DE|DESAG|Saarburg
DE|DESAR|Salzgitter
DE|DESAS|Sassnitz
DE|DESAU|Schacht-Audorf
DE|DESCJ|Lommatzsch
DE|DESCN|Saarbrucken
DE|DESCV|Schleiden
DE|DESCW|Schweinfurt
DE|DESDD|Steenodde, Amrum
DE|DESDE|Sande, Friesland
DE|DESDI|Schalding
DE|DESDT|Schwedt
DE|DESE8|Seeshaupt
DE|DESEF|Schelldorf
DE|DESEH|Sehestedt/Eider
DE|DESEP|Sostrop
DE|DESFL|Schonfeld
DE|DESGW|Schwelgern
DE|DESH2|Schaprode
DE|DESH4|Altengors
DE|DESKN|Stephanskirchen
DE|DESKS|Salbke
DE|DESL5|Stahlbrode
DE|DESLQ|Schluettsiel
DE|DESLS|Schleswig
DE|DESLZ|Sulzbach-Laufen
DE|DESMA|Sankt Margarethen
DE|DESN2|Stein
DE|DESNC|Sunching
DE|DESNE|Sehnde
DE|DESNP|Stolpe
DE|DESNR|Schnackenburg
DE|DESOC|Stollhofen
DE|DESPD|Schopsdorf
DE|DESPE|Speyer
DE|DESPI|Spiekeroog
DE|DESPS|Schulper Neuensiel
DE|DESQJ|Sesslach
DE|DESRA|Serrig
DE|DESRI|Schweringen
DE|DESRP|Stockhausen-Illfurth
DE|DESSL|Hesselte
DE|DESTA|Stade
DE|DESTB|Straubing
DE|DESTD|Strande
DE|DESTL|Stralsund
DE|DESTS|Stader Sand
DE|DESUD|Suderstapel
DE|DESWF|Schwaigern
DE|DESWQ|Schwanfeld
DE|DESWS|Steinwiesen
DE|DESWT|Schwentinental
DE|DESWW|Wedtlenstedt
DE|DESWZ|Schwarzenbruck
DE|DESXD|Ottendorf
DE|DESXE|Seelbach
DE|DESZ8|Schozach
DE|DETAE|Tangermunde
DE|DETAR|Taben
DE|DETBN|Trebbin
DE|DETCH|Toepchin
DE|DETCN|Teuchern
DE|DETEJ|Ballrechten
DE|DETER|Osterwald
DE|DETGM|Thungersheim
DE|DETHR|Thierhaupten
DE|DETHU|Thune
DE|DETJE|Lutjenburg
DE|DETKD|Treis-Karden
DE|DETLB|Strehla/Elbe
DE|DETLD|Bresteland
DE|DETLT|Teltow
DE|DETMH|Torfmoorholle
DE|DETMM|Temmels
DE|DETNR|Wittenberge
DE|DETOE|Tonning
DE|DETOS|Tossens
DE|DETOY|Tholey
DE|DETRD|Osterronfeld
DE|DETRF|Trochtelfingen
DE|DETRH|Trechtingshausen
DE|DETRI|Trier
DE|DETRT|Traben-Trarbach
DE|DETRV|Travemunde
DE|DETSH|Albertshofen
DE|DETSU|Tiessau
DE|DETTP|Platten
DE|DETTR|Wettringen
DE|DETWZ|Thallwitz
DE|DETYN|Thurnau
DE|DEUBG|Bad Durrenberg
DE|DEUBT|Laubegast
DE|DEUCK|Ueckermunde
DE|DEUDF|Braunsdorf
DE|DEUEB|Uberlingen
DE|DEUEL|Uelzen
DE|DEUES|Uesen
DE|DEUET|Uetersen
DE|DEUH7|Udenheim
DE|DEUHF|Suhrendorf
DE|DEUKI|Neukieritzsch
DE|DEULM|Ulm, DE
DE|DEULS|Mulsen
DE|DEUND|Gmund am Tegernsee
DE|DEUPS|Upschort
DE|DEURR|Burladingen
DE|DEUSD|Usedom
DE|DEUSF|Budelsdorf
DE|DEUTA|Lauta
DE|DEUTT|Schuttertal
DE|DEV44|Vinn
DE|DEVAR|Varel
DE|DEVBS|Vilsbiburg
DE|DEVEJ|Vetschau
DE|DEVEN|Venne
DE|DEVGF|Vilgertshofen
DE|DEVIU|Vienenburg
DE|DEVIW|Vierow
DE|DEVNA|Venhaus
DE|DEVOC|Vockfey
DE|DEVOE|Volklingen
DE|DEVOL|Volkach
DE|DEVRD|Voerde
DE|DEVRW|Viewrow
DE|DEVTT|Vitte (Hiddensee)
DE|DEVTZ|Vielitz
DE|DEVVH|Hohn
DE|DEWAC|Westeraccumersiel
DE|DEWAR|Warnemunde
DE|DEWAZ|Wabern
DE|DEWB2|Willmersdorf
DE|DEWE5|Wester-Ohrstedt
DE|DEWED|Wedel
DE|DEWEE|Weener
DE|DEWES|Wesel
DE|DEWEW|Wewelsfleth
DE|DEWFA|Wutha-Farnroda
DE|DEWGQ|Wehingen
DE|DEWHP|Wipperdorf
DE|DEWIB|Wiesbaden
DE|DEWIE|Wiesens
DE|DEWIF|Wischhafen
DE|DEWIH|Wisch
DE|DEWIK|Wiek
DE|DEWIL|Wilster
DE|DEWIM|Wimmer
DE|DEWIS|Wismar
DE|DEWIT|Wittlage
DE|DEWKE|Wankendorf
DE|DEWKK|Weikersheim
DE|DEWKZ|Wickrath
DE|DEWLE|Walheim
DE|DEWLM|Walsum
DE|DEWMM|Wemmetsweiler
DE|DEWNG|Weissenburg in Bayern
DE|DEWNH|Windheim
DE|DEWNI|Winnweiler
DE|DEWNL|Wandersleben
DE|DEWNT|Wedlenstedt
DE|DEWNU|Weissenthurm
DE|DEWOB|Wolfsburg
DE|DEWOE|Worth am Rhein
DE|DEWOG|Worringen
DE|DEWOL|Wolgast
DE|DEWOR|Worms
DE|DEWRI|Wrist
DE|DEWRY|Wremen
DE|DEWTA|Worth an der Donau
DE|DEWTG|Wittenberg
DE|DEWTM|Wertheim
DE|DEWTP|Waltrop
DE|DEWTU|Wittichenau
DE|DEWUE|Wurzburg
DE|DEWVN|Wilhelmshaven
DE|DEWWH|Windsbach
DE|DEWWI|Weilerswist
DE|DEWYK|Wyk auf Fohr
DE|DEXAX|Euerfeld
DE|DEXFW|Finkenwerder
DE|DEXMP|Monheim, DE XMP
DE|DEXRT|Herbertingen
DE|DEXXX|RIS Inland waterways, DE
DE|DEXZS|Handeloh
DE|DEYSF|Seifhennersdorf
DE|DEYWX|Waxweiler
DE|DEZ4Z|Michelbach am Heuchelberg
DE|DEZAI|Zaisertshofen
DE|DEZB4|Sulzberg
DE|DEZH8|Zehren
DE|DEZHA|Zahna
DE|DEZHD|Zehdenick
DE|DEZIN|Zinnowitz
DE|DEZIS|Zingst
DE|DEZIZ|Zaisenhausen
DE|DEZLT|Zeltingen-Rachtig
DE|DEZMU|Salzmunde
DE|DEZOR|Zorge
DE|DEZRH|Zechlinerhutte
DE|DEZTH|Zeuthen
DE|DEZVE|Ihrlerstein
DE|DEZZH|Zuzenhausen
DE|DEZZL|Zellertal
DJ|DJDCT|Doraleh Container Terminal
DJ|DJDMJ|Damerjog
DJ|DJJIB|Djibouti, DJ
DJ|DJPOD|Djibouti, DJ POD
DK|DKAAB|Abenra
DK|DKAAL|Aalborg
DK|DKAAR|Aarhus
DK|DKAGE|Allinge
DK|DKAGH|Agger Havn
DK|DKAGO|Agerso
DK|DKAK3|Akirkeby
DK|DKANH|Anholt
DK|DKARD|Arosund
DK|DKARK|Aroskobing
DK|DKARO|Aro
DK|DKASA|Asaa
DK|DKASH|Aggersund
DK|DKASK|Asko
DK|DKASN|Assens
DK|DKASV|Asnasvarkets Havn
DK|DKAUB|Augustenborg
DK|DKAVE|Avedorevarkets Havn
DK|DKAVK|Avernak By
DK|DKAVN|Avernakke Havn
DK|DKBAG|Bagenkop
DK|DKBAL|Ballen
DK|DKBBG|Bovlingbjerg
DK|DKBDX|Bandholm
DK|DKBGO|Baago
DK|DKBGZ|Bogense
DK|DKBLA|Blavand
DK|DKBLB|Ballebro
DK|DKBLU|Baelum
DK|DKBOG|Bogo By
DK|DKBOS|Bojden
DK|DKBRB|Brabrand
DK|DKBRH|Branden Havn
DK|DKCPH|Kobenhavn
DK|DKCSO|Christianso Havn
DK|DKDAN|Cementfabriken Dania
DK|DKDAS|Dansk Salts Havn
DK|DKDN6|Dannemare
DK|DKDRA|Dragor
DK|DKDYS|Dyssegard
DK|DKEBJ|Esbjerg
DK|DKEBT|Ebeltoft
DK|DKEDL|Endelave
DK|DKEGN|Egense
DK|DKEK4|Eskilstrup
DK|DKEND|Egernsund
DK|DKENS|Enstedvarket Havn
DK|DKEOT|Styrtom
DK|DKFAA|Faaborg
DK|DKFAK|Fakse Ladeplads Havn
DK|DKFDH|Frederikshavn
DK|DKFDS|Frederikssund
DK|DKFDV|Frederiksvark
DK|DKFEJ|Fejo
DK|DKFER|Ferritslev
DK|DKFGS|Feggesund
DK|DKFMO|Femo
DK|DKFRC|Fredericia
DK|DKFRK|Fovling
DK|DKFUH|Fur
DK|DKFYH|Fynshav
DK|DKGDM|Gudhjem
DK|DKGED|Gedser
DK|DKGFH|Gulfhavn
DK|DKGLY|Glyngore
DK|DKGRA|Grasten
DK|DKGRE|Grenaa
DK|DKGTS|Glatved Strand
DK|DKHAD|Haderslev
DK|DKHAN|Hanstholm
DK|DKHAS|Hals
DK|DKHBA|Humlebak
DK|DKHBK|Holbak
DK|DKHBO|Hobro
DK|DKHDH|Hardeshoj
DK|DKHEJ|Hejls
DK|DKHER|Herning
DK|DKHHV|Hammerhavn
DK|DKHIR|Hirtshals
DK|DKHJ3|Hojby
DK|DKHJT|Hjerting
DK|DKHLS|Helsingor
DK|DKHNB|Havneby
DK|DKHOH|Hou Havn
DK|DKHOR|Horsens
DK|DKHSB|Holstebro
DK|DKHSL|Hasle
DK|DKHSU|Hadsund
DK|DKHUN|Hundested
DK|DKHVA|Hvalpsund
DK|DKHVN|Havnso
DK|DKHVS|Hvide Sande
DK|DKHVT|Hellebak
DK|DKHWO|Hov
DK|DKJEL|Jelling
DK|DKJUE|Juelsminde
DK|DKKAL|Kalundborg
DK|DKKAR|Karlslunde
DK|DKKBG|Klintebjerg
DK|DKKBK|Karrebaksminde
DK|DKKBY|Kyndbyvaerkets Havn
DK|DKKDM|Kollund Mole
DK|DKKGL|Kongsdal Harbour
DK|DKKHV|Knudshoved
DK|DKKII|Saint Kilian
DK|DKKK4|Abybro
DK|DKKLH|Klintholm Havn
DK|DKKLP|Kleppen
DK|DKKOG|Koge
DK|DKKOK|Kolby Kas
DK|DKKOL|Kolding
DK|DKKON|Cementfabrikken Kongsdal Havn
DK|DKKRA|Kragenas
DK|DKKRR|Korsor
DK|DKKT4|Kettinge
DK|DKKTD|Kerteminde
DK|DKKTP|Kastrup
DK|DKKVR|Kvarndrup
DK|DKLGR|Logstor
DK|DKLHH|Lindholm Havn
DK|DKLIN|Lindo Havn
DK|DKLOH|Lohals
DK|DKLUN|Lundeborg
DK|DKLVG|Lemvig
DK|DKLYO|Lyngs Odde Havn
DK|DKMAS|Masnedo
DK|DKMID|Middelfart
DK|DKMKH|Masnedovaerkets Havn/Vordingborg
DK|DKMNK|Munkebo
DK|DKMNS|Masnedsund
DK|DKMOM|Mommark
DK|DKMRB|Marbak Havn
DK|DKMRR|Mariager
DK|DKMRS|Marstal
DK|DKN3S|Nykobing Sjaelland
DK|DKNAK|Nakskov
DK|DKNBG|Nyborg
DK|DKNDB|Nordby Havn, Fano
DK|DKNEX|Nekso
DK|DKNGB|Nagbol
DK|DKNHN|Nordhavn
DK|DKNR4|Nyrup
DK|DKNRE|Norre Aaby
DK|DKNRS|Norresundby
DK|DKNSD|Norre Snede
DK|DKNTD|Nysted
DK|DKNUD|Nassund
DK|DKNVD|Nastved
DK|DKNYB|Nyborg Lystbadehavn
DK|DKNYF|Nykobing Falster
DK|DKNYM|Nykobing Mors
DK|DKODE|Odense
DK|DKOMO|Omo
DK|DKOOT|Charlottenlund
DK|DKORE|Orehoved, Falster
DK|DKORO|Oro
DK|DKOTB|sterby Havn
DK|DKRAN|Randers
DK|DKRD4|Rude
DK|DKRDH|Rodvig Havn
DK|DKRDK|Rodekro
DK|DKRKB|Rudkobing
DK|DKRKE|Roskilde
DK|DKRMO|Romo
DK|DKRNN|Ronne
DK|DKROD|Rodbyhavn
DK|DKROF|Rodby
DK|DKROR|Aalborg Portland Cementfabrikk
DK|DKRRV|Rorvig
DK|DKRYS|Ryslinge
DK|DKSAE|Saby
DK|DKSAX|Sakskobing
DK|DKSB2|Stroby
DK|DKSBK|Stubbekobing
DK|DKSD7|Sandved
DK|DKSDA|Sydals
DK|DKSDO|Skaro/Drejo
DK|DKSEO|Sejero
DK|DKSF2|Store Fuglede
DK|DKSGD|Sonderborg
DK|DKSH6|Store Heddinge
DK|DKSIT|Stigsnaes Inter Terminal
DK|DKSK3|Skodsborg
DK|DKSKA|Skagen
DK|DKSKH|Skovshoved
DK|DKSKV|Skive
DK|DKSL2|Sollested
DK|DKSLB|Silkeborg
DK|DKSLV|Salvig Havn
DK|DKSM6|Store Merlose
DK|DKSN2|Snertinge
DK|DKSN7|Stensved
DK|DKSNE|Snekkersten
DK|DKSNO|Stryno
DK|DKSNY|Sundby/Mors
DK|DKSOB|Soby Havn
DK|DKSPB|Spodsbjerg Havn
DK|DKSSK|Skalskor
DK|DKSSV|Studstrupvarkets Havn
DK|DKSTA|Stavning
DK|DKSTB|Strib Havn
DK|DKSTE|Stege
DK|DKSTG|Stignasvarkets Havn
DK|DKSTN|Stigsnas
DK|DKSTP|Stevns Pier
DK|DKSTR|Struer
DK|DKSTT|Statoil-Havnen
DK|DKSUE|Sundsore
DK|DKSVA|Svaneke
DK|DKSVE|Svendborg
DK|DKSVG|Sandvig
DK|DKSVV|Stalvalsevarket
DK|DKTB4|Toreby
DK|DKTED|Thisted
DK|DKTJL|Tjele
DK|DKTKB|Tikob
DK|DKTMD|Torsminde
DK|DKTN3|Tune
DK|DKTNO|Tuno
DK|DKTRG|Torrig
DK|DKTRO|Troense
DK|DKTRS|Tars
DK|DKTUB|Tuborg
DK|DKTYB|Tyboron
DK|DKUNX|Masnedsund Godningshamn
DK|DKVAE|Vallensbak
DK|DKVB2|Vejby
DK|DKVBN|Vordingborg Nordhavnen
DK|DKVBS|Vordingborg Sydhavnen
DK|DKVEJ|Vejle
DK|DKVEN|Veno Havn
DK|DKVES|Vestero Havn, Laso
DK|DKVG4|Vaggerlose
DK|DKVK7|Vekso
DK|DKVM2|Vemmelev
DK|DKVNG|Vang Havn
DK|DKVOR|Vordingborg
DK|DKVRE|Avedore
DK|DKVSV|Norjyllandsvarkets havn
DK|DKVT2|Vesterborg
DM|DMADM|Anse du Mai
DM|DMBEL|Belfast, DM
DM|DMPOR|Portsmouth, DM
DM|DMRSU|Roseau
DO|DOAZU|Azua
DO|DOBAN|Bani
DO|DOBAV|Bavaro
DO|DOBCC|Boca Chica, DO
DO|DOBQL|Barcequillo
DO|DOBRX|Barahona
DO|DOCAI|Catalina Island, DO
DO|DOCAL|Cayo Levantado
DO|DOCAU|Caucedo
DO|DOCBJ|Cabo Rojo
DO|DOCDC|Casa de Campo
DO|DOHAI|Rio Haina
DO|DOHIG|Higuey
DO|DOINA|Bajos de Haina
DO|DOLRM|La Romana
DO|DOMAN|Manzanillo, DO
DO|DOOCO|Ocoa Bay
DO|DOPAL|Puerto Palenque
DO|DOPDR|Pedernales
DO|DOPOP|Puerto Plata
DO|DOPUO|Puerto Libertador
DO|DOPVA|Puerto Viejo de Azua
DO|DOSDQ|Santo Domingo
DO|DOSFN|San Francisco de Macoris
DO|DOSNX|Sabana de la Mar
DO|DOSNZ|Sanchez
DO|DOSPM|San Pedro de Macoris
DO|DOSTI|Santiago de los Caballeros
DO|DOVAL|Villa Altagracia
DZ|DZ2ON|Oran Dry Port
DZ|DZAAE|Annaba (ex Bone)
DZ|DZALG|Alger (Algiers)
DZ|DZAZW|Arzew
DZ|DZBHA|Bethioua
DZ|DZBIU|Bouinane
DZ|DZBJA|Bejaia (ex Bougie)
DZ|DZBSF|Benisaf
DZ|DZBTA|Bethoula
DZ|DZCHE|Cherchell
DZ|DZCOL|Collo
DZ|DZDEL|Dellys
DZ|DZDJE|Djen-Djen
DZ|DZDJI|Jijel (ex Djidjelli)
DZ|DZGHA|Ghardaia
DZ|DZGHZ|Ghazaouet
DZ|DZKHE|Kherrata
DZ|DZMOS|Mostaganem
DZ|DZORN|Oran
DZ|DZROU|Rouiba
DZ|DZSKI|Skikda (ex Philippeville)
DZ|DZTBS|Tebessa
DZ|DZTEN|Tenes
DZ|DZTLM|Tlemcen
EC|ECAYO|Puerto Ayora, Isla Santa Cruz
EC|ECBAQ|Puerto Baquerizo Moreno
EC|ECBHA|Bahia de Caraquez
EC|ECBLI|Bartolome Island
EC|ECCAR|Pedro Carbo
EC|ECCAT|Caleta Tagus
EC|ECDUN|Duran
EC|ECEBL|Balao
EC|ECESM|Esmeraldas
EC|ECESP|Espanola Island
EC|ECFLO|Floreana Island
EC|ECGUA|Guayas
EC|ECGYE|Guayaquil
EC|ECLLD|La Libertad, EC
EC|ECLPT|La Puntilla
EC|ECMEC|Manta
EC|ECOCC|Coca
EC|ECPBG|Puerto Balao Grande
EC|ECPBO|Puerto Bolivar, EC
EC|ECPEG|Puerto Egas
EC|ECPEV|Puerto Nuevo
EC|ECPSJ|Posorja
EC|ECPUN|Puna
EC|ECRAB|Rabida Island
EC|ECSLR|San Lorenzo, EC
EC|ECSNC|Salinas, EC
EC|ECSYM|Seymour
EC|ECTEP|Tepre
EC|ECVIL|Puerto Villamil, Isla Isabela
EC|ECZTL|Zapotal
EE|EEABJ|Abaja Sadam
EE|EEABR|Abruka
EE|EEADV|Admirali Vaikesadam
EE|EEAEN|Aegna
EE|EEAHO|Ahoi Joesadam
EE|EEAKS|Alajoe Kalasadam
EE|EEASE|Aseri
EE|EEASV|Aseri Vaikesadam
EE|EEATL|Atla
EE|EEBEK|Bekkeri
EE|EEDIR|Dirhami
EE|EEEIS|Eisma
EE|EEHAA|Haapsalu
EE|EEHII|Hiiessaare
EE|EEHLD|Haldi
EE|EEHLT|Heltermaa
EE|EEHRA|Hara Sadam, EE
EE|EEHRS|Hara Sadam, EE HRS
EE|EEHUN|Hundipea
EE|EEHVV|Haapsalu Veskiviigi
EE|EEJAP|Japsi Kalasadam
EE|EEJEP|Joe Paadisadam
EE|EEJGP|Jaagupi
EE|EEJHT|Juheta
EE|EEJKR|Joekaaru
EE|EEJOS|Narva Linnasadam
EE|EEKAK|Kakumae
EE|EEKAL|Kalana
EE|EEKAM|Kalmakula Sadam
EE|EEKAP|Karlova Paadisadam
EE|EEKAS|Kalasadam
EE|EEKBN|Kaberneeme Sadam
EE|EEKDL|Kardla
EE|EEKDR|Kudrukula Sadam
EE|EEKEJ|Kesse-Jaani
EE|EEKEL|Kelvingi
EE|EEKGS|Koiguste
EE|EEKGV|Koguva
EE|EEKHN|Kihnu
EE|EEKII|Kiideva
EE|EEKJK|Kalevi Jahtklubi
EE|EEKKE|Kurkse
EE|EEKKS|Kassari Sadam
EE|EEKLD|Kaldu
EE|EEKLE|Kallaste, EE
EE|EEKLK|Koljunuki
EE|EEKLL|Kallaste, EE KLL
EE|EEKLN|Kelnase
EE|EEKLR|Kallaste Rannasadam
EE|EEKND|Kunda
EE|EEKNG|Kungla
EE|EEKOL|Kolkja
EE|EEKPA|Karepa Sadam
EE|EEKRG|Korgessaare
EE|EEKSA|Karsa
EE|EEKSN|Kastna
EE|EEKSP|Kaunispe
EE|EEKUG|Narva Kulgu Sadam
EE|EEKUI|Kuivastu
EE|EEKUR|Kuressaare sadam
EE|EEKVI|Kaavi Paadisadam
EE|EEKVR|Kavaru
EE|EELAN|Laane
EE|EELAO|Lao
EE|EELAT|Laatsa
EE|EELAU|Lautri
EE|EELEN|Lennusadam
EE|EELEP|Leppneeme
EE|EELHK|Lehtma Kalurisadam
EE|EELHS|Lahesuu
EE|EELHT|Lehtma
EE|EELIN|Lindi, EE
EE|EELIU|Liu
EE|EELKS|Laaksaare
EE|EELMA|Lomala
EE|EELNJ|Luunja
EE|EELNR|Lounaranna
EE|EELPN|Leppneeme Kalasadam
EE|EELPS|Lopesuu
EE|EELSA|Loksa
EE|EELSL|Lohusalu
EE|EELUI|Luige Vaikesadam
EE|EEMAH|Mahu Sadam
EE|EEMAN|Manilaiu
EE|EEMDR|Miiduranna
EE|EEMEH|Mehikoorma Sadam
EE|EEMIH|Mihkli Sadam
EE|EEMNI|Manni
EE|EEMNT|Montu
EE|EEMNV|Montu Vaikelaevade Sadam
EE|EEMRL|Merelaiu
EE|EEMRS|Meeruse
EE|EEMTV|Mustvee
EE|EEMUG|Muuga
EE|EEMUN|Munalaiu
EE|EEMUR|Muratsi Sadam
EE|EENAI|Naissaare
EE|EENAS|Nasva
EE|EENJD|Nasva Joesadam
EE|EENJS|Narva-Joesuu Sadam
EE|EENME|Neeme
EE|EENOB|Noblessneri
EE|EENRM|Nurme
EE|EENST|Naistlaiu Sadam
EE|EENVA|Nova Sadam
EE|EEOIU|Oiu
EE|EEOMR|Omedu Rand
EE|EEORI|Orissaare
EE|EEORJ|Orjaku
EE|EEOSM|Osmussaare Sadam
EE|EEOST|Osterby
EE|EEOTI|Oti
EE|EEOTS|Otsa
EE|EEPAA|Paatsalu
EE|EEPAP|Papissaare Sadam
EE|EEPAR|Patareisadam
EE|EEPAS|Paljassaare
EE|EEPHL|Pihelgalaiu
EE|EEPIR|Pirita
EE|EEPLN|Paldiski Pohjasadam
EE|EEPLS|Paldiski Lounasadam
EE|EEPRE|Piirissaare Sadam
EE|EEPRI|Peerni
EE|EEPRJ|Purtse Jahisadam
EE|EEPRK|Purtse Kalasadam
EE|EEPRL|Prangli Lounasadam
EE|EEPRN|Parnu
EE|EEPRV|Parnu Sadama Vaikesadam
EE|EEPSM|Pae Sadam
EE|EEPSV|Paslepa-Viigi Sadam
EE|EEPUR|Purtse
EE|EEPUS|Pusi
EE|EEPVS|Piirivalvesadam
EE|EERAJ|Raja
EE|EERBS|Rebase Paadisadam
EE|EERGR|Roograhu
EE|EERHK|Rohukula
EE|EERJS|Ristna Jahisadam
EE|EERLB|Ralby Sadam
EE|EERLS|Ristna Lounasadam
EE|EERMS|Roomassaare
EE|EERNG|Ringsu
EE|EERNM|Rannametsa
EE|EERNV|Rohuneeme Vaikesadam
EE|EERON|Rohuneeme
EE|EEROO|Roopa
EE|EERPI|Rapina
EE|EERST|Ristna
EE|EERUV|Ruhve
EE|EERVS|Remniku Vanasadam
EE|EESAM|Salmistu
EE|EESAS|Sassukvere
EE|EESGS|Saaga Sadam
EE|EESHL|Suur-Holmi
EE|EESIG|Sigatsuaru Vaikesadam
EE|EESLE|Salme Joesadam
EE|EESLM|Sillamae
EE|EESLN|Salinomme
EE|EESMA|Saaremaa sadam
EE|EESNK|Salinomme Kalasadam
EE|EESNP|Salinomme Paadisadam
EE|EESOE|Soela
EE|EESRA|Saarepera
EE|EESRU|Soru
EE|EESRV|Soru Vaikelaevasadam
EE|EESSO|Soo
EE|EESUA|Suaru
EE|EESUK|Suaru Kalasadam
EE|EESUL|Suur-Lootsi
EE|EESUR|Suurpea
EE|EESUS|Suursadam
EE|EESVI|Sviby
EE|EESVS|Saastna Vanasadam
EE|EETAL|Taaliku Sadam
EE|EETGI|Triigi
EE|EETIL|Tilgu
EE|EETJA|Turja Sadam
EE|EETJS|Tori Joesadam
EE|EETLL|Tallinn
EE|EETLT|Tuletorni
EE|EETLV|Talvesadam
EE|EETMA|Tarkma
EE|EETMN|Tammneeme Sadam
EE|EETOI|Toila
EE|EETPL|Tapurla
EE|EETRE|Treimani
EE|EETRU|Turusadam
EE|EETRV|Tarvastu
EE|EEUIS|Uisusadam
EE|EEURE|Kuressaare
EE|EEURG|Urgoru Paadisadam
EE|EEVAN|Vanasadam
EE|EEVAR|Varssu
EE|EEVDU|Voidu
EE|EEVEB|Vene-Balti
EE|EEVEE|Veere, EE
EE|EEVER|Vergi
EE|EEVIK|Vikati Sadam
EE|EEVIN|Viinistu Sadam
EE|EEVIR|Virtsu
EE|EEVIS|Virtsu Kalasadam
EE|EEVLR|Valmeranna
EE|EEVNA|Vasknarva
EE|EEVNJ|Varnja Sadam
EE|EEVOI|Voiste
EE|EEVOK|Voopsu Kulasadam
EE|EEVOP|Voopsu
EE|EEVOS|Vosu
EE|EEVPA|Vahtrepa Sadam
EE|EEVPS|Varbla Puhkekula
EE|EEVRA|Varska Sadam
EE|EEVRI|Varati
EE|EEVRK|Vorkaia
EE|EEVRS|Varese Sadam
EE|EEVSG|Vana-Sauga Sadam
EE|EEVTR|Vaike-Turu
EE|EEVUS|Vasknarva Uussadam
EE|EEVVM|Veere Vanasadam
EE|EEVVN|Vasknarva Paadisadam
EE|EEVVS|Virtsu Vanasadam
EE|EEWJS|Westmeri Jahisadam
EE|EEWST|Westmeri
EG|EGADA|Al Adabiyah
EG|EGAGN|Abu Ghosoun
EG|EGAIS|Ain Sukhna
EG|EGAKI|Abu Kir
EG|EGALY|El Iskandariya (Alexandria)
EG|EGAQU|Al Qusayr
EG|EGARY|Al Amriyah
EG|EGAUE|Abu Rudeis
EG|EGAZA|Abu Zenimah
EG|EGBGB|Atakka Dry Port
EG|EGDAM|Dumyat (Damietta)
EG|EGDOM|Dome Marina
EG|EGEDK|El Dekheila
EG|EGEPP|Marsa Egyptian Propylene & Polypropylene
EG|EGGAL|Galala Marina
EG|EGGEI|Geisum Terminal
EG|EGGLB|Port Ghalib
EG|EGGUA|El-Guna (El Gouna)
EG|EGHAM|Hamrawein
EG|EGHRG|Hurghada
EG|EGIKU|Idku
EG|EGMAH|Mersa El Hamra
EG|EGMEA|Porto Marina El Alamein
EG|EGNUW|Nuwaiba
EG|EGOPT|Marsa Oriental Petrochemicals
EG|EGPIB|Port Ibrahim
EG|EGPSD|Port Said
EG|EGPSE|Port Said East
EG|EGPTK|Port Tewfik
EG|EGRAB|Ras Budran
EG|EGRAG|Ras Gharib
EG|EGRSH|Ras Shukheir
EG|EGRSU|Ras Sudr
EG|EGSBY|Soma Bay Marina
EG|EGSGA|Safaga
EG|EGSIN|South Sinai (Ganoub Sinai)
EG|EGSOK|Sokhna Port
EG|EGSSH|Sharm ash Shaykh
EG|EGSUZ|As Suways (Suez)
EG|EGTOR|El Tor
EG|EGWAF|Wadi Feiran
EH|EHEAI|Ejbei Uad el Aabd
ER|ERASA|Assab
ER|ERMSW|Massawa (Mitsiwa)
ES|ES2BL|Lloseta
ES|ES2TT|Ametlla
ES|ES2VA|Vallecillo
ES|ES4SS|Santurtz
ES|ES8TC|Rejected
ES|ESAAQ|Santiago del Campo
ES|ESAAW|Sa Canal
ES|ESABH|Abanto
ES|ESACA|Alcanar
ES|ESACE|Lanzarote
ES|ESACH|Aceuchal
ES|ESAD6|Nuevo Baztan
ES|ESADR|Adra
ES|ESADS|Alameda de La Sagra
ES|ESADT|Alcaudete de la Jaya
ES|ESAGA|Agaete
ES|ESAGD|La Guardia
ES|ESAGG|Argelaguer
ES|ESAGP|Malaga, ES
ES|ESAGU|Aguilas
ES|ESALA|Villarreal de Alava
ES|ESALC|Alicante
ES|ESALG|Algeciras
ES|ESALT|Algorta
ES|ESALX|Almendricos
ES|ESAMP|Ampuero
ES|ESAMX|Almorox
ES|ESARI|Arguineguin
ES|ESARN|Arenys de Mar
ES|ESARZ|Allariz
ES|ESAS8|Cabuenes
ES|ESASL|Andosilla
ES|ESATO|El Astillero
ES|ESATQ|Ataquines
ES|ESAVS|Aviles
ES|ESAXO|A Baiuca
ES|ESAYA|Ayamonte
ES|ESAYR|Ayora
ES|ESB8C|Bacaicoa
ES|ESBAT|La Batlloria
ES|ESBBJ|Brena Baja
ES|ESBCN|Barcelona
ES|ESBDA|Benegida
ES|ESBDF|Barbate
ES|ESBDP|Banyeres del Penedes
ES|ESBEM|Benidorm
ES|ESBGG|Berlanga
ES|ESBGJ|Berguenda
ES|ESBIO|Bilbao
ES|ESBLA|Blanes
ES|ESBLR|Begur
ES|ESBMO|Benimodo
ES|ESBOA|Boadilla del Monte
ES|ESBOS|Burgo de Osma
ES|ESBPM|Porreras
ES|ESBRL|Burela
ES|ESBRM|Bermeo
ES|ESBRX|Burriana
ES|ESBS3|Binissalem
ES|ESBSL|Bermiyo Sallago
ES|ESBU3|Benicull
ES|ESBVN|Buenavista del Norte
ES|ESC9A|Calles
ES|ESCAD|Cadiz, ES
ES|ESCAQ|Riudecanyes
ES|ESCAR|Cartagena, ES
ES|ESCAS|Castellon de la Plana
ES|ESCBD|Cambados
ES|ESCBL|Cambrils
ES|ESCBP|Cabo de Palos
ES|ESCBS|Cala Sabina
ES|ESCBZ|Cabezuela
ES|ESCC7|Escorca
ES|ESCCN|Corcubion
ES|ESCCX|Carcaixent
ES|ESCDI|Carrizal
ES|ESCDK|Las Casas de Alcanar
ES|ESCED|Cedeira
ES|ESCEE|Cee
ES|ESCEL|Celeiro
ES|ESCES|Capellades
ES|ESCEU|Ceuta
ES|ESCFL|Casillas Flores
ES|ESCGE|Calonge
ES|ESCGG|Campllong
ES|ESCGR|Consuegra
ES|ESCHR|Caleta de Sebo
ES|ESCHZ|Puebla de Sancho Perez
ES|ESCIV|Ciervana
ES|ESCJE|Costa Adeje
ES|ESCNO|Carino
ES|ESCOI|Catoira
ES|ESCPA|Campoamor
ES|ESCPL|Campanillas
ES|ESCQU|Carranque
ES|ESCRG|Cabo Roig
ES|ESCRI|Cierbena
ES|ESCRP|Carpio Tajo
ES|ESCRS|Carboneras
ES|ESCSN|Cisneros
ES|ESCSO|Castropol
ES|ESCUD|Cuarte de Huerva
ES|ESCUR|Castro-Urdiales
ES|ESCUT|Morro del Jable
ES|ESCVJ|Victoria de Acentejo
ES|ESCZT|Camarzana Tera
ES|ESDAG|Dos Aguas
ES|ESDBA|Deba
ES|ESDBO|Playa Den Bossa
ES|ESDEJ|Valdetorres de Jarama
ES|ESDGS|Villandangos
ES|ESDNA|Denia
ES|ESDPQ|Darsena Pesquera
ES|ESDRI|Derio
ES|ESEAS|San Sebastian, ES
ES|ESEBO|Cebolla
ES|ESECT|El Casar de Talamanca
ES|ESEDL|Estadilla
ES|ESEGR|Grove
ES|ESEJC|Ejea de los Caballeros
ES|ESEKZ|Eskoriatza
ES|ESELV|Elvillar
ES|ESEMP|Empuriabrava
ES|ESENG|Enguera
ES|ESENT|Entoma
ES|ESEOO|El Pedernoso
ES|ESESC|Escombreras
ES|ESETH|Huete
ES|ESEUG|Santa Eugenia
ES|ESEWE|Fuenterrabia
ES|ESEZC|Ezcaray
ES|ESFAL|Fuente-Alamo
ES|ESFLD|Formentera Island
ES|ESFNC|La Font den Carros
ES|ESFRA|Frades
ES|ESFRM|Fermoselle
ES|ESFRO|Ferrol
ES|ESFSL|Fuensalida
ES|ESFUE|Puerto del Rosario-Fuerteventura
ES|ESGAN|Gandia
ES|ESGAR|Garrucha
ES|ESGCR|Santa Maria de Guia de Gran Canaria
ES|ESGCS|El Grao
ES|ESGDL|Godella
ES|ESGDM|Salvaterra de Mino
ES|ESGDR|Grajal de Ribera
ES|ESGGA|Garriguella
ES|ESGIJ|Gijon
ES|ESGLE|La Escala (L'Escala)
ES|ESGND|Puerto de Granadilla
ES|ESGRC|Garachico
ES|ESGRT|Lagartera
ES|ESGRY|Grao
ES|ESGTL|Gran Tarajal
ES|ESGTX|Getxo
ES|ESGU6|Fontanar
ES|ESGVA|Cigales
ES|ESGYA|Granyanella
ES|ESHDA|Horta de Avinyo
ES|ESHDD|Hinojosa del Duque
ES|ESHHU|Castillazuelo
ES|ESHIE|Puerto de la Estaca
ES|ESHIG|Higuera la Real
ES|ESHLL|Hormilla
ES|ESHSN|Hermisende
ES|ESHTY|Hontanaya
ES|ESHUR|Humilladero
ES|ESHUV|Huelva
ES|ESHVC|Sanxenxo
ES|ESIAS|Camarinas
ES|ESIBZ|Ibiza
ES|ESITE|Belchite
ES|ESITR|Iturriotz
ES|ESIUA|Iurreta
ES|ESJAV|Javea
ES|ESJON|Burujon
ES|ESJRM|San Julian de Ramis
ES|ESJUE|Guijuelo
ES|ESKLL|La Ametlla de Mar
ES|ESL4O|Lodoso
ES|ESLAN|Lanciego
ES|ESLAP|Lapuebla de Labarca
ES|ESLAX|Lage
ES|ESLCG|La Coruna (A Coruna)
ES|ESLCR|Los Cristianos
ES|ESLE6|Torrente
ES|ESLEC|Lecumberri
ES|ESLEI|Almeria
ES|ESLEK|Lekeitio
ES|ESLEL|Calella
ES|ESLES|La Estaca
ES|ESLGC|La Graciosa
ES|ESLGU|Legutiano
ES|ESLIT|Lizartza
ES|ESLIU|San Feliu de Buxalleu
ES|ESLJO|La Llagosta
ES|ESLLO|Lloret de Mar
ES|ESLMN|La Minosa
ES|ESLPA|Las Palmas de Gran Canaria
ES|ESLPC|Puebla del Caraminal
ES|ESLPF|La Poble de Farnals
ES|ESLRT|La Restinga
ES|ESLSD|Los Santos de la Humosa
ES|ESLSI|Los Silos
ES|ESLSL|La Seu d'Urgell
ES|ESLTV|Moral de Calatrava
ES|ESLUQ|Luque
ES|ESLZR|La Zarza
ES|ESM8M|San Mames De Meruelo
ES|ESM8U|Mourente
ES|ESMAH|Mahon, Menorca
ES|ESMAI|Malpica (Malpica de Bergantinos)
ES|ESMAT|La Matanza
ES|ESMBY|Mombuey
ES|ESMCZ|Mozoncillo
ES|ESMEC|Meco
ES|ESMED|El Medano
ES|ESMET|Miguel Esteban
ES|ESMGA|Mugia
ES|ESMGN|Magan
ES|ESMGR|Mugardos
ES|ESMIA|Mesia
ES|ESMIC|Miraclamp
ES|ESMIR|Miramar, ES
ES|ESMIX|Miranda de Ebro
ES|ESMLJ|Murillo de Rio Leza
ES|ESMLN|Melilla
ES|ESMLO|Maliano
ES|ESMMA|Malgrat de Mar
ES|ESMNF|Montefrio
ES|ESMOA|Moana
ES|ESMOG|Mogarraz
ES|ESMOI|Montiel
ES|ESMOJ|Mojacar
ES|ESMOT|Motril
ES|ESMPG|Marin, Pontevedra
ES|ESMQU|Mascaraque
ES|ESMRJ|Madridejos
ES|ESMRN|Maracena
ES|ESMRS|Muros
ES|ESMSN|Masnou
ES|ESMTC|Montblanc
ES|ESMTQ|Montesquiu
ES|ESMTU|Motrico (Mutriku)
ES|ESMUN|Munguia
ES|ESMUS|Musel-Arnao
ES|ESNAA|Ayegui
ES|ESNBL|Noblejas
ES|ESNCA|Inca
ES|ESNCO|Coristanco
ES|ESNDD|Las Noras de Daza
ES|ESNJE|Najera
ES|ESNLL|Santa Olalla
ES|ESNNN|Bunuiel
ES|ESNRA|Salinas De Pamplona
ES|ESNRT|Monserrat
ES|ESNTR|Mentrida
ES|ESNVS|Noves
ES|ESOLY|Olias del Rey
ES|ESOLZ|Olazagutia
ES|ESOMR|Mora, ES
ES|ESOND|Ondarroa
ES|ESONS|Obanos
ES|ESOOP|Cadaques
ES|ESORJ|Orjiva
ES|ESOSR|Oroso
ES|ESOTG|Ortigueira
ES|ESOTO|Rotova
ES|ESOUT|Outes
ES|ESOZL|Orzola
ES|ESPAF|Pajara Fuerteventura
ES|ESPAL|Palamos
ES|ESPAN|Pantoja
ES|ESPAS|Pasajes
ES|ESPAZ|Pilar de la Horadada
ES|ESPBU|Pancorbo
ES|ESPCN|Picassent
ES|ESPCO|Puerto Colom
ES|ESPD3|Puerto de la Selva
ES|ESPDS|Puerto de Sagunto
ES|ESPET|Petra, ES
ES|ESPEV|Pontevedra
ES|ESPGU|Puerto de Guimar
ES|ESPIT|Pitillas
ES|ESPJC|Polina Jucar
ES|ESPLC|Polanco
ES|ESPLI|Playa Ingles
ES|ESPMI|Palma de Mallorca
ES|ESPNY|Sant Antoni de Portmany
ES|ESPOR|Portugalete
ES|ESPPS|Puerto de Playa de Santiago
ES|ESPRE|Puerto Calero
ES|ESPRG|Puig-reig
ES|ESPRO|Puerto Rosario
ES|ESPRT|Portosin
ES|ESPSJ|Playa San Juan
ES|ESPSL|Posada de Llanera
ES|ESPSM|Puerto de Santa Maria
ES|ESPSO|Pola de Siero
ES|ESPTM|Puertomarin
ES|ESPTN|Son (Puerto del Son)
ES|ESPUC|Puerto del Carmen
ES|ESPVA|Puras
ES|ESPVG|Puerto de Vega
ES|ESQFU|Corralejo
ES|ESQIS|Quismondo
ES|ESQIU|Ciudadela
ES|ESQLY|Playa Blanca
ES|ESRA5|Rajadell
ES|ESRAL|Sarral
ES|ESRBI|Ribeira (Santa Uxia)
ES|ESRBS|Ribadesella
ES|ESRDA|Alcala del Rio
ES|ESRDE|Rubielos de Mora
ES|ESRDP|Renedo de Pielago
ES|ESREG|Rioseco de Guriezo
ES|ESRES|Casar de Caceres
ES|ESRIB|Ribadeo
ES|ESROM|El Rompido
ES|ESRON|Lantaron
ES|ESROS|Rosas
ES|ESROT|Rota
ES|ESRPL|Ripoll
ES|ESRRS|Ferreras
ES|ESRTA|Renteria
ES|ESRUE|Rueda
ES|ESRUM|Santo Angel
ES|ESRUZ|Puerto de la Cruz
ES|ESS8C|Santervas De Campos
ES|ESS9S|Salinas de Oro
ES|ESSAA|San Antonio, ES
ES|ESSAD|Sada
ES|ESSAG|Sagunto
ES|ESSAP|San Pedro Pescador
ES|ESSAS|San Asensio
ES|ESSAT|Salinetas
ES|ESSBT|San Bartolome de Tirajana
ES|ESSCI|San Ciprian
ES|ESSCR|San Carlos de la Rapita
ES|ESSCT|Santa Cruz de Tenerife
ES|ESSDG|Sallent de Gallego
ES|ESSDR|Santander
ES|ESSEO|San Esteban de Pravia
ES|ESSER|Serra, ES
ES|ESSEW|Sena
ES|ESSFL|Sant Feliu de Llobregat
ES|ESSFO|San Fernando, ES
ES|ESSFU|Sant Feliu de Guixols
ES|ESSGD|Santa Agueda
ES|ESSGT|San Agustin
ES|ESSID|San Isidro de Duenas
ES|ESSIO|Casasimarro
ES|ESSIS|Sils
ES|ESSIT|Sitges
ES|ESSJ2|Sant Jordi
ES|ESSJN|San Juan de Nivea
ES|ESSJO|Sant Joan Despi
ES|ESSL4|Sant Lluis
ES|ESSL8|Sobradelo
ES|ESSMD|Sant Miquel de Fluvia
ES|ESSNR|Santurce
ES|ESSO8|San Miguel Del Arroyo
ES|ESSOL|El Port
ES|ESSOV|Sollana
ES|ESSP4|Sanguineda
ES|ESSPC|Santa Cruz de La Palma
ES|ESSPO|Santa Pola
ES|ESSPP|San Pedro del Pinatar
ES|ESSPQ|San Pedro Ceque
ES|ESSRH|San Roman de Hornija
ES|ESSSG|San Sebastian de la Gomera
ES|ESSTE|Santa Eulalia del Rio
ES|ESSUM|Sumarcarcer
ES|ESSUR|Santa Ursula
ES|ESSVB|San Vicente de la Barquera
ES|ESSVI|San Vicente, ES
ES|ESSVQ|Sevilla
ES|ESSXX|Sangenjo
ES|ESTAL|El Tarajal
ES|ESTAR|Tarragona
ES|ESTAZ|Tazacorte
ES|ESTBR|Tabara
ES|ESTBZ|Tabuenca
ES|ESTDC|Trobajo del Cerecedo
ES|ESTDY|Tordoya
ES|ESTEM|Tembleque
ES|ESTG2|Les Borges del Camp
ES|ESTHO|Torre Horadada
ES|ESTJF|Tijarafe
ES|ESTJI|La Tejita
ES|ESTJQ|Tejina
ES|ESTKG|Tossa (Tossa de Mar)
ES|ESTMS|Torre de Miguel Sesmero
ES|ESTO9|Palomeque
ES|ESTOR|Torrevieja
ES|ESTOT|Tortosa
ES|ESTRE|Trebujena
ES|ESTRF|Tarifa
ES|ESTRR|Torredembarra
ES|ESTRU|Trubia
ES|ESTRY|Real de Montroy
ES|ESTT2|La Selva del Camp
ES|ESTTO|Treto
ES|ESTVC|Tornavacas
ES|ESUCC|Belmonte, ES
ES|ESUIS|Ucieda
ES|ESUNY|Avinyo
ES|ESURI|Llauri
ES|ESURZ|Urroz
ES|ESV7N|Vidania
ES|ESV8C|San Cristobal de Entrevinas
ES|ESV8M|Villasana De Mena
ES|ESVBN|Villabona
ES|ESVCC|Vallcarca
ES|ESVEZ|Rossburgh
ES|ESVGO|Vigo
ES|ESVGR|Valle Gran Rey
ES|ESVIL|Villagarcia de Arosa
ES|ESVIT|Vitoria-Gasteiz
ES|ESVIV|Viveiro
ES|ESVJO|Valera de Abajo
ES|ESVLC|Valencia
ES|ESVLG|Villanueva y Geltru (Vilanova i la Geltru)
ES|ESVVR|Vivares
ES|ESVZM|Vizmalo
ES|ESVZO|Vimianzo
ES|ESVZR|Vinaroz
ES|ESZ8N|Zalain
ES|ESZ8R|Echarri-Aranaz
ES|ESZAZ|Zaragoza, ES
ES|ESZMF|Sauzal
ES|ESZUE|Zuera
ES|ESZZ4|Villaflor
FI|FIAHL|Alholmen
FI|FIAJO|Ajos
FI|FIAKK|Asikkala
FI|FIBAR|Baronsalmi
FI|FIBRA|Brando
FI|FIBRO|Bromarv
FI|FIDEG|Degerby
FI|FIDLS|Dalsbruk (Taalintehdas)
FI|FIDLS|Taalintehdas (Dalsbruk)
FI|FIDRA|Dragsfjard
FI|FIECK|Eckero
FI|FIEJO|Eurajoki (Euraaminne)
FI|FIEJO|Euraaminne (Eurajoki)
FI|FIEM2|Elamajarvi
FI|FIENK|Enonkoski
FI|FIESP|Esbo (Espoo)
FI|FIESP|Espoo (Esbo)
FI|FIFAR|Farjsundet
FI|FIFOG|Foglo
FI|FIFOR|Forby
FI|FIGDB|Gottby (Godby)
FI|FIGUL|Gullo
FI|FIHAK|Hakkola
FI|FIHAL|Halonen
FI|FIHAO|Hailuoto
FI|FIHAR|Harvaluoto
FI|FIHAU|Haukipudas
FI|FIHEL|Helsingfors (Helsinki)
FI|FIHEL|Helsinki
FI|FIHIM|Himanka
FI|FIHIT|Hiitinen
FI|FIHKO|Hango (Hanko)
FI|FIHKO|Hanko (Hango)
FI|FIHMA|Himankakyla
FI|FIHMN|Fredrikshamn (Hamina)
FI|FIHMN|Hamina (Fredrikshamn)
FI|FIHOG|Hogsara
FI|FIHOU|Houtskari (Houtskar)
FI|FIHOU|Houtskar (Houtskari)
FI|FIHVM|Hirvensalmi
FI|FIIIS|Idensalmi (Iisalmi)
FI|FIIIS|Iisalmi (Idensalmi)
FI|FIIMA|Imatra
FI|FIINI|Inio
FI|FIINK|Inga (Inkoo)
FI|FIINK|Inkoo (Inga)
FI|FIISN|Isnas
FI|FIJAN|Janakkala
FI|FIJOE|Joensuu
FI|FIJOU|Joutseno
FI|FIJUK|Juuka
FI|FIJUS|Jussaro
FI|FIJYV|Jyvaskyla
FI|FIKAN|Kantlax (Kaitalahti)
FI|FIKAS|Kaskinen (Kasko)
FI|FIKAS|Kasko (Kaskinen)
FI|FIKEM|Kemi/Tornea (Kemi/Tornio)
FI|FIKEM|Kemi/Tornio (Kemi/Tornea)
FI|FIKES|Kesalahti
FI|FIKIM|Kemio (Kimito)
FI|FIKIM|Kimito (Kemio)
FI|FIKIR|Kirkniemi
FI|FIKJO|Kalajoki
FI|FIKK5|Kalliola
FI|FIKKR|Kokar
FI|FIKKV|Koskenkorva
FI|FIKLA|Klamila
FI|FIKLV|Kallviken
FI|FIKNT|Kantvik
FI|FIKOJ|Kojonkulma
FI|FIKOK|Karleby (Kokkola)
FI|FIKOK|Kokkola (Karleby)
FI|FIKOR|Korpo (Korppoo)
FI|FIKOR|Korppoo (Korpo)
FI|FIKPL|Kaipola
FI|FIKRO|Kronvik
FI|FIKRS|Kristiinankaupunki (Kristinestad)
FI|FIKRS|Kristinestad (Kristiinankaupunki)
FI|FIKSN|Kasnas
FI|FIKTK|Kotka
FI|FIKTQ|Kitee
FI|FIKUM|Kumlinge
FI|FIKUO|Kuopio
FI|FIKUR|Kuru
FI|FIKUS|Gustavs (Kustavi)
FI|FIKUS|Kustavi (Gustavs)
FI|FIKVH|Koverhaara (Koverhar)
FI|FIKVH|Koverhar (Koverhaara)
FI|FILAK|Lakulahti
FI|FILAN|Langnas
FI|FILAP|Lappohja (Lappvik)
FI|FILAP|Lappvik (Lappohja)
FI|FILHO|Halosenlahti
FI|FILLO|Lapaluoto
FI|FILLX|Lielax
FI|FILOV|Loviisa (Lovisa)
FI|FILOV|Lovisa (Loviisa)
FI|FILPJ|Lappajarvi
FI|FILPP|Lappeenranta (Villmanstrand)
FI|FILPP|Villmanstrand (Lappeenranta)
FI|FILSK|Lindkoski
FI|FILUA|Luumaki
FI|FILUK|Laukaa
FI|FILUV|Luvia
FI|FILVB|Lovbole
FI|FIMAA|Maaninka
FI|FIMER|Merikarvia (Sastmola)
FI|FIMER|Sastmola (Merikarvia)
FI|FIMHQ|Maarianhamina (Mariehamn), FI
FI|FIMHQ|Mariehamn (Maarianhamina), FI
FI|FIMIK|Mikkeli (Sankt Michel)
FI|FIMIK|Sankt Michel (Mikkeli)
FI|FIMRS|Marsund
FI|FIMTY|Mantyluoto
FI|FIMUL|Multia
FI|FIMUN|Munsala
FI|FIMUS|Mustola
FI|FINAU|Nagu (Nauvo)
FI|FINAU|Nauvo (Nagu)
FI|FINLI|Naantali (Nadendal)
FI|FINLI|Nadendal (Naantali)
FI|FINLS|Nilsia
FI|FINOU|Nousiainen (Nousis)
FI|FINUR|Nurmes
FI|FIOLK|Olkiluoto
FI|FIOUL|Oulu (Uleaborg)
FI|FIOUL|Uleaborg (Oulu)
FI|FIPAA|Parola
FI|FIPAH|Parhalahti
FI|FIPAR|Parainen (Pargas)
FI|FIPAR|Pargas (Parainen)
FI|FIPER|Pernaja (Perna)
FI|FIPER|Perna (Pernaja)
FI|FIPK9|Piikkio
FI|FIPNL|Pennala
FI|FIPOH|Pohjankuru (Skuru)
FI|FIPOH|Skuru (Pohjankuru)
FI|FIPOR|Bjorneborg (Pori)
FI|FIPOR|Pori (Bjorneborg)
FI|FIPRK|Parikkala
FI|FIPRS|Jakobstad (Pietarsaari)
FI|FIPRS|Pietarsaari (Jakobstad)
FI|FIPRV|Borga (Porvoo)
FI|FIPRV|Porvoo (Borga)
FI|FIPSI|Poitsila
FI|FIPT2|Pihtipudas
FI|FIPUH|Puhos
FI|FIPUU|Puumala
FI|FIRAA|Brahestad (Raahe)
FI|FIRAA|Raahe (Brahestad)
FI|FIRAU|Rauma (Raumo)
FI|FIRAU|Raumo (Rauma)
FI|FIREP|Reposaari
FI|FIRHU|Rouhu
FI|FIRIS|Ristiina
FI|FIROY|Roytta
FI|FIRTR|Rautaruukki
FI|FIRUI|Ruovesi
FI|FIRUO|Ruotsinpyhtaa (Stromfors)
FI|FIRUO|Stromfors (Ruotsinpyhtaa)
FI|FIRVN|Rovaniemi
FI|FIRYM|Rimito (Rymattyla)
FI|FIRYM|Rymattyla (Rimito)
FI|FISAL|Salo
FI|FISAN|Sando (Santasaari)
FI|FISAR|Finby (Sarkisalo)
FI|FISBG|Suomenlinna (Sveaborg)
FI|FISBG|Sveaborg (Suomenlinna)
FI|FISII|Siilinjarvi
FI|FISIP|Sibbo (Sipoo)
FI|FISIP|Sipoo (Sibbo)
FI|FISKB|Skogby
FI|FISKI|Skinnarvik
FI|FISKU|Skutviken
FI|FISKV|Kilpilahti (Skoldvik)
FI|FISKV|Skoldvik (Kilpilahti)
FI|FISLY|Siltakyla (Broby)
FI|FISMA|Summa
FI|FISNA|Snappertuna
FI|FISSI|Sarkisalmi
FI|FISTR|Stromma
FI|FISUL|Sunila
FI|FISVK|Sulkava
FI|FISVL|Nyslott (Savonlinna)
FI|FISVL|Savonlinna (Nyslott)
FI|FITAI|Ekenas (Tammisaari)
FI|FITAI|Tammisaari (Ekenas)
FI|FITEI|Teijo
FI|FITES|Tessvar
FI|FITHK|Tahkoluoto
FI|FITJO|Tessjo (Tesjoki)
FI|FITKU|Turku (Abo)
FI|FITKU|Abo (Turku)
FI|FITMP|Tammerfors (Tampere)
FI|FITMP|Tampere (Tammerfors)
FI|FITOJ|Tojby
FI|FITOK|Tolkis (Tolkkinen)
FI|FITOK|Tolkkinen (Tolkis)
FI|FITOR|Tornea (Tornio)
FI|FITOR|Tornio (Tornea)
FI|FITOT|Tottesund
FI|FITSD|Tervsund
FI|FITVA|Tvarminne
FI|FITVS|Taivassalo (Tovsala)
FI|FITVS|Tovsala (Taivassalo)
FI|FIUIM|Uimaharju
FI|FIUKI|Nystad (Uusikaupunki)
FI|FIUKI|Uusikaupunki (Nystad)
FI|FIUKP|Nykarleby (Uusikaarlepyy)
FI|FIUKP|Uusikaarlepyy (Nykarleby)
FI|FIULV|Ulvila
FI|FIUSK|Uskila
FI|FIUUS|Uusi-Valamo/Heinavesi
FI|FIVAA|Vaasa (Vasa)
FI|FIVAA|Vasa (Vaasa)
FI|FIVAR|Vartsala
FI|FIVAS|Vestlax
FI|FIVEI|Veitsiluoto
FI|FIVEL|Velkua
FI|FIVIR|Varpuniemi (Kello)
FI|FIVJK|Varjakka
FI|FIVKO|Valko (Valkom)
FI|FIVKO|Valkom (Valko)
FI|FIVKT|Vuoksen Terminal
FI|FIVRA|Virrat (Virdois)
FI|FIVRK|Varkaus
FI|FIVSS|Vuosaari (Nordsjo)
FI|FIVTF|Vastanfjard
FI|FIWAS|Vasklot (Vaskiluoto)
FI|FIYXP|Yxpila
FI|FIZBQ|Perttula
FJ|FJDEN|Denarau
FJ|FJELL|Ellington Wharf
FJ|FJLBS|Labasa
FJ|FJLEV|Levuka
FJ|FJLTK|Lautoka
FJ|FJMAL|Malau (Labasa)
FJ|FJMOM|Momi
FJ|FJNAM|Nambouwalu
FJ|FJRTA|Rotuma
FJ|FJSIN|Singatoka
FJ|FJSUV|Suva
FJ|FJSVU|Savusavu
FJ|FJVAT|Vatia Wharf
FJ|FJVUD|Vuda
FJ|FJWAI|Wairiki
FK|FKFBE|Fox Bay
FK|FKPSY|Port Stanley, FK
FM|FMEAU|Eauripik Atoll
FM|FMFSI|Faisi
FM|FMGAF|Gaferut Atoll
FM|FMIFA|Ifalik Atoll
FM|FMKSA|Kosrae (ex Kusaie)
FM|FMLUK|Lukunor Atoll
FM|FMNGA|Ngatik
FM|FMPLW|Puluwat
FM|FMPNI|Pohnpei (ex Ponape)
FM|FMPUL|Pulap Island
FM|FMSAT|Satawal
FM|FMSOR|Sorol Atoll
FM|FMTKK|Chuuk (ex Truk)
FM|FMWOL|Woleai Atoll
FM|FMYAP|Yap
FO|FOEDI|Eidi
FO|FOFUG|Fuglafjordur
FO|FOHUS|Husevig
FO|FOHYV|Hoyvik
FO|FOKOL|Kollafjordur
FO|FOKVI|Klaksvik
FO|FOLOP|Lopra
FO|FONLS|Nolsoy
FO|FONSK|Noryskali
FO|FORVK|Runavik
FO|FOSJO|Sjovar havn
FO|FOSKA|Skali
FO|FOSMJ|Solmundefjord
FO|FOSRV|Sorvagur
FO|FOSTR|Strendur
FO|FOSYN|Streymnes
FO|FOTHO|Thorshavn
FO|FOTOF|Toftir
FO|FOTOR|Torshavn
FO|FOTVO|Tvoroyri
FO|FOVAG|Vagur
FO|FOVES|Vestmanhavn
FO|FOVID|Vadair
FR|FR33G|Plassac
FR|FR3CG|Bessan
FR|FR43H|Olonzac
FR|FR4MM|Malestroit
FR|FR4PS|Plesse
FR|FR4S4|Saint-Andre-de-la-Roche
FR|FR4VA|Villesequelande
FR|FR5EP|Epervans
FR|FR5TB|Saint-Trojan-les-Bains
FR|FR69R|Chasselay
FR|FR8AY|Uzemain
FR|FR8GT|Guitalens-l'Albarede
FR|FR8LV|Landunvez
FR|FR9AV|Vadencourt
FR|FR9DS|Dieue-Sur-Meuse
FR|FR9SS|Ressons-le-Long
FR|FRA84|Aubais
FR|FRA86|Achery
FR|FRAA2|Asnelles
FR|FRAAH|Apach
FR|FRAAI|Bouliac
FR|FRAAO|Aramon
FR|FRABA|Rabastens
FR|FRABB|Abbeville
FR|FRAD5|Tourouzelle
FR|FRADB|Andernos-les-Bains
FR|FRAEO|Auvers-sur-Oise
FR|FRAGF|Agen
FR|FRAGK|Le Cap-d'Agde
FR|FRAIQ|Audruicq
FR|FRAJA|Ajaccio
FR|FRAJB|Saint-Jouin-Bruneval
FR|FRAJK|Brasles
FR|FRAJR|Argeliers
FR|FRAMI|Amiens
FR|FRAMS|Ambes
FR|FRANO|Langon
FR|FRANT|Antibes
FR|FRAO7|Chardonnay
FR|FRAQS|Asnieres-sur-Seine
FR|FRAQX|Redessan
FR|FRARC|Arcachon
FR|FRARD|Ardres
FR|FRARJ|Puyricard
FR|FRARL|Arles
FR|FRARR|Arras
FR|FRAUD|Audierne
FR|FRAUF|Auxerre
FR|FRAVN|Avignon
FR|FRAWS|Aiserey
FR|FRAXY|Argancy
FR|FRAYT|Aytre
FR|FRAYW|Ay
FR|FRB6P|Beaumont-de-Pertuis
FR|FRBAI|Indre
FR|FRBAS|Bassens
FR|FRBAU|Boucau
FR|FRBAV|Bavilliers
FR|FRBAY|Bayonne, FR
FR|FRBBB|Val d'Oust
FR|FRBCA|Beaucaire
FR|FRBCJ|Le Barcares
FR|FRBCQ|Boissettes
FR|FRBDD|Bidart
FR|FRBEP|Brazey-en-Plaine
FR|FRBES|Brest
FR|FRBET|Bethune
FR|FRBEV|Berville-sur-Mer
FR|FRBFT|Botans
FR|FRBG2|Saint-Bonnet-sur-Gironde
FR|FRBG6|Hiers-Brouage
FR|FRBH4|Bourcefranc-le-Chapus
FR|FRBHC|Bouchain
FR|FRBIA|Bastia
FR|FRBIQ|Biarritz
FR|FRBKD|Roquefort-des-Corbieres
FR|FRBLD|Bar-le-Duc
FR|FRBLF|Balaruc-les-Bains
FR|FRBM3|La Beaumette
FR|FRBM7|Bernieres-sur-Mer
FR|FRBM8|Bricqueville-sur-Mer
FR|FRBMT|Beaumont-sur-Oise
FR|FRBN2|Binic
FR|FRBN4|Le Bonhomme
FR|FRBOD|Bordeaux
FR|FRBOI|Bouguenais
FR|FRBOL|Boulogne-sur-Mer
FR|FRBON|Bonifacio
FR|FRBPS|Blenod-les-Pont-a-Mousson
FR|FRBQA|Bauvin
FR|FRBQH|La Bussiere-sur-Ouche
FR|FRBQT|Brebotte
FR|FRBR5|La Barbotiere
FR|FRBRQ|Brebieres
FR|FRBSC|Bonsecours
FR|FRBSM|Bonneuil-sur-Marne
FR|FRBSN|Besancon
FR|FRBTU|Betton
FR|FRBXO|Bollene
FR|FRBYE|Blaye
FR|FRC26|Chanos-Curson
FR|FRC2H|Chausey
FR|FRC2P|Capo Pertusato
FR|FRCA2|Cuxac-d'Aude
FR|FRCAW|Cabourg
FR|FRCBT|Capbreton
FR|FRCC4|Chassey-le-Camp
FR|FRCCK|Cantois
FR|FRCCN|Cerons
FR|FRCCP|Cubzac-les-Ponts
FR|FRCDH|Castets-en-Dorthe
FR|FRCDX|Capendu
FR|FRCEQ|Cannes
FR|FRCER|Cherbourg-en-Cotentin
FR|FRCFG|Chateauneuf-le-Rouge
FR|FRCFR|Caen
FR|FRCGF|Le Sourn
FR|FRCHM|Charleville-Mezieres
FR|FRCIJ|Le Cailar
FR|FRCJO|Cepoy
FR|FRCKT|Cruet
FR|FRCKY|Cancale
FR|FRCL2|La Cerlangue
FR|FRCLY|Calvi
FR|FRCM4|Charly-sur-Marne
FR|FRCMC|Chamblanc
FR|FRCMP|Compiegne
FR|FRCMR|Colmar
FR|FRCMT|Chaumont
FR|FRCN5|Centuri
FR|FRCN6|Le Controis-en-Sologne
FR|FRCNG|Cognac
FR|FRCOC|Concarneau
FR|FRCOZ|Caronte
FR|FRCP3|Capinghem
FR|FRCQ4|Locmariaquer
FR|FRCQD|Cendrecourt
FR|FRCQF|Calais
FR|FRCQG|Caumont-sur-Garonne
FR|FRCQN|Chateau-Landon
FR|FRCQQ|Caplong
FR|FRCQR|Cruscades
FR|FRCR4|Creancey
FR|FRCRL|Creil, FR
FR|FRCS2|La Chapelle-Saint-Sauveur
FR|FRCS5|Chenac-Saint-Seurin-d'Uzet
FR|FRCSD|Creches-sur-Saone
FR|FRCSM|Chalons-en-Champagne
FR|FRCSS|Chalon-sur-Saone
FR|FRCT2|Coustellet
FR|FRCT4|Chaillevette
FR|FRCXA|Chatillon-Saint-Jean
FR|FRCXS|Chatillon-sur-Loire
FR|FRCXY|Cordemais
FR|FRCYI|Chamilly
FR|FRDAD|Saint-Martin-d'Ardeche
FR|FRDAL|Dallon
FR|FRDAS|Saint-Martin-d'Ablois
FR|FRDBE|Benodet
FR|FRDC2|Cheminas
FR|FRDCG|Saint-Cast-le-Guildo
FR|FRDCJ|Saint-Christoly-Medoc
FR|FRDDR|Deyme
FR|FRDEI|Denneville
FR|FRDEN|Denain
FR|FRDGD|Damgan
FR|FRDIJ|Dijon
FR|FRDKK|Dunkerque
FR|FRDLJ|L'Ile-d'Olonne
FR|FRDML|Dom-le-Mesnil
FR|FRDMS|Dormans
FR|FRDMV|Demangevelle
FR|FRDNJ|Dions
FR|FRDNZ|Billy-le-Grand
FR|FRDOL|Deauville
FR|FRDON|Donges
FR|FRDPE|Dieppe
FR|FRDRZ|Douarnenez
FR|FRDUT|Lanildut
FR|FRDVT|Darvault
FR|FRDXG|Le Lion-d'Angers
FR|FRDXZ|Pupillin
FR|FRDYJ|Moidrey
FR|FRE29|Etel
FR|FRE7M|Le Martelet
FR|FRECI|Ecuelles
FR|FREDU|Dieulouard
FR|FREEX|Vereux
FR|FREFG|Bonnelles
FR|FREFR|Chateauneuf-de-Gadagne
FR|FREG5|Vallabregues
FR|FREGE|Labege
FR|FREGG|Epagne-Epagnette
FR|FREGR|Segre
FR|FREHA|Brehan
FR|FREHN|Le Chesne
FR|FREHU|Ercheu
FR|FREHY|Brethenay
FR|FREIO|Etiolles
FR|FREM2|Essomes-sur-Marne
FR|FREMR|Porquerolles
FR|FRENC|Nancy
FR|FREP5|Epineuil
FR|FREQN|Le Quesne
FR|FRER4|Erome
FR|FRER5|Cers
FR|FRESB|Esbly
FR|FRESM|Etalondes
FR|FRET2|Etretat
FR|FRETA|Etalans
FR|FRETB|Berre-l'Etang
FR|FRETN|Menton
FR|FREUI|Lerouville
FR|FREVD|Pleneuf-Val-Andre
FR|FREVR|Evry
FR|FREXS|Estaires
FR|FREYZ|Eyrein
FR|FREZX|Comps
FR|FRF29|Pont-Aven
FR|FRF2V|Fermanville
FR|FRF3M|Fresnes-sur-Marne
FR|FRFA3|Francueil
FR|FRFAU|Fresnes-sur-Escaut
FR|FRFAX|Boncourt-le-Bois
FR|FRFBH|Monfaucon
FR|FRFBI|Fougeres-sur-Bievre
FR|FRFBL|Fublaines
FR|FRFDR|Fraisse-des-Corbieres
FR|FRFEC|Fecamp
FR|FRFEY|Feyzin
FR|FRFIE|Fontafie
FR|FRFL9|Flamanville
FR|FRFMA|Fumay
FR|FRFNS|Flins
FR|FRFOP|Fontaine-le-Port
FR|FRFOS|Fos-sur-Mer
FR|FRFS4|Saint-Pair-sur-Mer
FR|FRFTB|Fort-Batard
FR|FRFTJ|Les Fougerets
FR|FRFUL|Feuilleres
FR|FRFUS|Fouesnant
FR|FRG2X|Groix
FR|FRG33|La Riviere
FR|FRG63|Perignat-les-Sarlieve
FR|FRG8R|Chusclan
FR|FRGAO|Gigny-sur-Saone
FR|FRGB2|Guethary
FR|FRGBQ|Guarbecque
FR|FRGCH|Guichen
FR|FRGCP|Grandcamp-Maisy
FR|FRGDM|La Grande-Motte
FR|FRGDS|Grande-Synthe
FR|FRGEW|Gueberschwihr
FR|FRGFR|Granville
FR|FRGFV|Lavigny
FR|FRGHD|Geudertheim
FR|FRGHG|La Hague
FR|FRGHT|Scharrachbergheim
FR|FRGJN|Mutigny
FR|FRGLA|Les Angles
FR|FRGLO|Gonfreville-l'Orcher
FR|FRGMS|Gujan-Mestras
FR|FRGNY|Grigny
FR|FRGON|Saint-Gereon
FR|FRGPI|Saint-Leger-le-Petit
FR|FRGPO|Grand-Fort-Philippe
FR|FRGRV|Gravelines
FR|FRGSU|Morsang-sur-Seine
FR|FRGT3|Louailles
FR|FRGTN|Genets
FR|FRGUR|Gauriac
FR|FRGUZ|Bouzigues
FR|FRGV6|Gravette
FR|FRGVL|Gennevilliers
FR|FRGXE|Guenrouet
FR|FRGXY|Gergy
FR|FRH57|Hartzviller
FR|FRH67|Hohwarth
FR|FRHAO|Chaumousey
FR|FRHBV|Heudebouville
FR|FRHDO|Hoedic
FR|FRHEJ|Puyguilhem
FR|FRHET|Hennebont
FR|FRHEY|Chessy
FR|FRHIY|Chierry
FR|FRHJK|Bonnencontre
FR|FRHMX|Ile-de-Batz
FR|FRHOG|Hombourg
FR|FRHON|Honfleur
FR|FRHOP|Hopital-Camfrout
FR|FRHOT|Ile-d'Houat
FR|FRHPY|Chipilly
FR|FRHRA|Soing-Cubry-Charentenay
FR|FRHRF|Harfleur
FR|FRHRN|Harnes
FR|FRHS2|Haisnes
FR|FRHSA|Hauteville-sur-Mer
FR|FRHSG|Hossegor
FR|FRHTI|Taden
FR|FRHUN|Huningue
FR|FRHV2|Hautvillers
FR|FRHY9|Cheny
FR|FRHYD|Bligny
FR|FRHYJ|Prinquiau
FR|FRHYR|Hyeres
FR|FRHZK|Crestet
FR|FRIAV|Saint-Savinien
FR|FRIBA|La Voge-les-Bains
FR|FRIDX|Ile-d'Aix
FR|FRIDY|L'Ile-d'Yeu
FR|FRIEC|Riec-sur-Belon
FR|FRIGS|Ingrandes
FR|FRIHR|Ile-de-Brehat
FR|FRIHS|Biaches
FR|FRIHT|Richemont
FR|FRILR|L'Ile-Rousse
FR|FRILS|Morainvilliers
FR|FRIOU|Issou
FR|FRIRT|Bissert
FR|FRIS4|Ile-de-Sein
FR|FRISG|Isle-Saint-Georges
FR|FRISM|Isigny-sur-Mer
FR|FRIUS|Les Trois Lacs
FR|FRIXY|Igney
FR|FRIY8|Chauffour
FR|FRIZO|Izon
FR|FRJAV|Javrezac
FR|FRJFM|Ondes
FR|FRJKI|Hordain
FR|FRJLP|Juan-les-Pins
FR|FRJMQ|Combertault
FR|FRJPL|Virey
FR|FRJUU|Jouarre
FR|FRJYS|La Penne-sur-Ouveze
FR|FRKAQ|Saint-Julien-de-Chedon
FR|FRKLO|Ponte Leccia
FR|FRKLU|Muides-sur-Loire
FR|FRKLY|Cruzy
FR|FRKRE|Kerlouan
FR|FRKRZ|Reigny
FR|FRL49|Lire
FR|FRL5T|Lignieres-de-Touraine
FR|FRL83|La Moutonne
FR|FRLA4|Lauris
FR|FRLA5|Lauraguel
FR|FRLAD|l'Ardoise
FR|FRLAI|Lannion
FR|FRLAV|Lavera
FR|FRLBD|La Bassee
FR|FRLCR|Le Creusot
FR|FRLCT|La Ciotat
FR|FRLD2|Logonna-Daoulas
FR|FRLDN|Landerneau
FR|FRLEH|Le Havre
FR|FRLEZ|Lezardrieux
FR|FRLF2|Lege-Cap-Ferret
FR|FRLFR|Le Fret
FR|FRLGM|Lagny-sur-Marne
FR|FRLGQ|Le Grand-Quevilly
FR|FRLGR|Le Grau-du-Roi
FR|FRLGU|le Guildo
FR|FRLIB|Libourne
FR|FRLIO|Lyon
FR|FRLIS|L'Isle-sur-la-Sorgue
FR|FRLJG|Illange
FR|FRLKJ|Campouriez
FR|FRLKL|Lesconil
FR|FRLKZ|Concoeur-et-Corboin
FR|FRLLE|Lille
FR|FRLLW|Villevallier
FR|FRLMD|la Mede
FR|FRLMW|La Maxe
FR|FRLMY|Limay
FR|FRLMZ|Limetz-Villez
FR|FRLN3|Landeda
FR|FRLN8|Landevennec
FR|FRLO6|Lanmodez
FR|FRLO7|Loche
FR|FRLO9|Chorey-les-Beaune
FR|FRLOA|Longueau
FR|FRLOC|Loctudy
FR|FRLOW|Loisy
FR|FRLP7|Lamor-Plage
FR|FRLPE|la Pallice
FR|FRLQ4|Tredrez-Locquemeau
FR|FRLQ5|Locquirec
FR|FRLQA|Le Mas-d'Agenais
FR|FRLQD|Lesdins
FR|FRLQG|Lamagistere
FR|FRLQT|Louvieres
FR|FRLRH|La Rochelle
FR|FRLRT|Lorient
FR|FRLSB|Les Billaux
FR|FRLSO|Les Sables-d'Olonne
FR|FRLTF|Les Trois-Fontaines
FR|FRLTR|Le Treport
FR|FRLTT|Le Trait
FR|FRLUQ|Lugrin
FR|FRLVE|Le Verdon-sur-Mer
FR|FRLWM|Le Moustoir
FR|FRLXA|Le Perreux-sur-Marne
FR|FRLZF|La Foret-Fouesnant
FR|FRM52|Vandieres
FR|FRM56|Sene
FR|FRM57|Vaux
FR|FRM75|Muids
FR|FRM89|Mailly-le-Chateau
FR|FRMAC|Macon
FR|FRMAU|Maubeuge
FR|FRMBT|Montbartier
FR|FRMCC|Morance
FR|FRMCQ|Macau, FR
FR|FRMDA|Mudaison
FR|FRMDW|Sainte-Maure-de-Peyriac
FR|FRME4|Merifons
FR|FRME5|Ile-Molene
FR|FRMEA|Meaux
FR|FRMEL|Melun
FR|FRMGU|Mauguio
FR|FRMHB|La Trinite-sur-Mer
FR|FRMJU|Moulle
FR|FRMJY|Colombier
FR|FRMKX|Crissay-sur-Manse
FR|FRML9|Molosmes
FR|FRMLH|Mulhouse
FR|FRMM6|Montmartin-sur-Mer
FR|FRMMJ|Saint-Androny
FR|FRMMV|Malmy
FR|FRMOS|Montargis
FR|FRMQA|Martot
FR|FRMQY|Millery
FR|FRMR3|Mornac-sur-Seudre
FR|FRMR6|Merignat
FR|FRMR7|Marolles
FR|FRMRN|Marans
FR|FRMRS|Marseille
FR|FRMRW|Mireval
FR|FRMSI|Mery-sur-Oise
FR|FRMT6|Montech
FR|FRMTD|Montbeliard
FR|FRMTX|Montoir-de-Bretagne
FR|FRMV2|Malleval
FR|FRMVG|Magnanville
FR|FRMWF|Blomac
FR|FRMWR|Marseillan
FR|FRMXN|Morlaix
FR|FRMYK|Moyencourt
FR|FRMZK|Le Meriot
FR|FRMZM|Metz
FR|FRMZS|Mezieres-sur-Seine
FR|FRN25|Nommay
FR|FRNAC|Carnac
FR|FRNCB|Le Conquet, FR
FR|FRNCE|Nice
FR|FRNEF|Neuf-Brisach
FR|FRNEH|Vognes
FR|FRNGI|Saint-Gilles, FR
FR|FRNLA|Sainte-Anne-sur-Vilaine
FR|FRNMA|Penmarch
FR|FRNMS|Nemours
FR|FRNMT|Sainte-Marie-du-Mont
FR|FRNNH|Channes
FR|FRNOP|Baden
FR|FRNOU|Port-la-Nouvelle
FR|FRNQU|Le Conquet, FR NQU
FR|FRNRH|Penmarc'H Point
FR|FRNSD|Lavans-les-Dole
FR|FRNTE|Nantes
FR|FRNTZ|Bantouzelle
FR|FRNUS|Nanteuil-sur-Aisne
FR|FRNVS|Nevers
FR|FRNYI|Neuilly-en-Sancerre
FR|FRNYY|Montallery
FR|FRNZ3|Monze
FR|FROEI|L'Oserie
FR|FROFF|Plogoff
FR|FROGB|Boulogne-Billancourt
FR|FROHP|Orchamps
FR|FROJA|Boutiers-Saint-Trojan
FR|FRONY|Cognocoli
FR|FROOZ|Chooz
FR|FROQL|Locmiquelic
FR|FROS2|Ouessant, FR
FR|FROSH|Lutzelbourg
FR|FROTM|Ottmarsheim
FR|FROTY|Le Crotoy
FR|FROUI|Ouistreham
FR|FROYI|Oigny-en-Valois
FR|FROYY|Saudoy
FR|FRP5C|Busnes
FR|FRP62|Pont-a-Vendin
FR|FRPAB|Pont-l'Abbe
FR|FRPAD|Pagny-la-Ville
FR|FRPAI|Paimpol
FR|FRPAJ|Pont-Arcy
FR|FRPAP|Pauillac
FR|FRPAR|Paris
FR|FRPBF|Paimbuf
FR|FRPC6|Saint-Nicolas
FR|FRPD2|Plombieres-les-Dijon
FR|FRPDB|Port-de-Bouc
FR|FRPDF|Ponteves
FR|FRPDH|Port-des-Barques
FR|FRPDU|Saint-Pierre-d'Autils
FR|FRPET|Petit-Couronne
FR|FRPF4|Etrigny
FR|FRPG5|Port de Goulee
FR|FRPGC|Plougrescant
FR|FRPGQ|Pogny
FR|FRPH4|Portiragnes
FR|FRPHG|Campagnac
FR|FRPHN|Pleudihen-sur-Rance
FR|FRPHT|Plichancourt
FR|FRPI2|Pirou
FR|FRPI9|Prefailles
FR|FRPJE|Port-Jerome
FR|FRPJH|Saint-Christophe-la-Couperie
FR|FRPJU|Pujaut
FR|FRPKL|Pouille
FR|FRPKM|Monnieres, FR
FR|FRPKS|Pouilly-sur-Loire
FR|FRPLR|Plerin
FR|FRPM6|Port Manec'h
FR|FRPNF|Port-Navalo
FR|FRPNH|Pont-d'Ouche
FR|FRPNU|Paillencourt
FR|FRPO4|Ota
FR|FRPOV|Port-Vendres
FR|FRPOX|Pontrieux
FR|FRPPL|Port-Louis, FR
FR|FRPQC|Pont-Rean
FR|FRPQE|Poses
FR|FRPRC|Pornic
FR|FRPRJ|Port-Joinville
FR|FRPRP|Propriano
FR|FRPS9|Perros-Guirec
FR|FRPSL|Port-Saint-Louis-du-Rhone
FR|FRPSX|Pont-Sainte-Maxence
FR|FRPTI|Pont-de-l'Isere
FR|FRPTV|Pontavert
FR|FRPUM|Precy-sur-Marne
FR|FRPVO|Porto-Vecchio
FR|FRPVX|Pont-de-Vaux
FR|FRPWA|Pernant
FR|FRPXZ|Plobsheim
FR|FRPYX|Pargny-sur-Saulx
FR|FRPZ3|Plouezec
FR|FRQBR|Camarsac
FR|FRQEN|Quenne
FR|FRQEY|Saint-Antoine-du-Queyret
FR|FRQGS|Soulanges
FR|FRQLC|Saint-Quentin-la-Motte-Croix-au-Bailly
FR|FRQLK|Denice
FR|FRQMM|Campagne
FR|FRQPL|Communay
FR|FRQQQ|Cormicy
FR|FRQRU|Quiberville
FR|FRQSC|Quinsac
FR|FRQSM|Crouttes-sur-Marne
FR|FRQSO|Samois-sur-Seine
FR|FRQTS|Santoche
FR|FRQUI|Quiberon
FR|FRQUL|Querqueville
FR|FRQVP|Demigny
FR|FRQWC|Chateauvert
FR|FRQWM|Reignier-Esery
FR|FRQXA|Reichsfeld
FR|FRQYR|Troyes
FR|FRQYV|Colombiers
FR|FRQZH|Serra-di-Ferro
FR|FRQZX|Camillac
FR|FRR26|Roche-Saint-Secret
FR|FRRAD|Radicatel
FR|FRRAV|Cravant
FR|FRRCO|Rochefort
FR|FRRDM|La Couarde-sur-Mer
FR|FRRDN|Redon
FR|FRRDT|La Redorte
FR|FRREI|Reichstett
FR|FRRF3|Toulenne
FR|FRRFA|Homps
FR|FRRH7|Taponas
FR|FRRHE|Reims
FR|FRRHP|Ouessant, FR RHP
FR|FRRLI|Ramillies
FR|FRRME|Armentieres
FR|FRRMO|Larmor-Baden
FR|FRRN3|Rions
FR|FRRNY|Frangy
FR|FRRON|Roncq
FR|FRROS|Roscoff
FR|FRROU|Roubaix
FR|FRRQE|Rech, FR
FR|FRRRB|Sarralbe
FR|FRRS4|Frossay
FR|FRRSA|Roquebrune-sur-Argens
FR|FRRSQ|Rosult
FR|FRRTB|Port-en-Bessin-Huppain
FR|FRRTE|Bourg-Charente
FR|FRRTV|Charteves
FR|FRRUN|Rungis
FR|FRRUR|Plouer-sur-Rance
FR|FRRVC|Rivecourt
FR|FRRXL|Rosieres-aux-Salines
FR|FRRYG|le Chateau Renard
FR|FRRYN|Royan
FR|FRRYY|Pierry
FR|FRRZT|Saint-Desirat
FR|FRRZW|Combaillaux
FR|FRRZX|Pujols-sur-Ciron
FR|FRS29|Saint-Pabu
FR|FRS2R|Saint-Martin-de-Re
FR|FRS4P|Santa-Maria-Poggio
FR|FRS5M|Saacy-sur-Marne
FR|FRS8C|Sercus
FR|FRSAR|Sarreguemines
FR|FRSB5|Sablons
FR|FRSBK|Saint-Brieuc
FR|FRSET|Sete
FR|FRSGT|Sainte-Gemmes-sur-Loire
FR|FRSIR|Saint-Remy
FR|FRSIT|Saint-Vit
FR|FRSL8|Saint-Laurent-sur-Mer
FR|FRSLV|Solesmes
FR|FRSML|Saint-Malo
FR|FRSMW|Samoreau
FR|FRSNM|Flammerans
FR|FRSNQ|Sance
FR|FRSNR|Saint-Nazaire
FR|FRSO6|Sauzon
FR|FRSP5|Saint-Paul, FR
FR|FRSPK|Spycker
FR|FRSQR|Saint-Pierre-Quiberon
FR|FRSQS|Saint-Christ-Briost
FR|FRSQV|Sandrancourt
FR|FRSRL|Saint-Raphael
FR|FRSS2|Saint-Saturnin
FR|FRSSK|Saint-Sebastien-sur-Loire
FR|FRSTP|Saint-Tropez
FR|FRSTQ|Saint-Quentin
FR|FRSUP|Seurre
FR|FRSVS|Saint-Valery-sur-Somme
FR|FRSWD|Saint-Wandrille-Rancon
FR|FRSXB|Strasbourg
FR|FRSYQ|Sauvoy
FR|FRSYY|Sailly-sur-la-Lys
FR|FRSZI|Saint-Nazaire-sur-Charente
FR|FRTBE|La Turballe
FR|FRTCJ|Chatillon-Coligny
FR|FRTEW|Le Thoronet
FR|FRTG4|Talmont-sur-Gironde
FR|FRTGH|Thomery
FR|FRTIG|Tigery
FR|FRTII|Talais
FR|FRTIM|Saint-Simon
FR|FRTIN|Pantin
FR|FRTJE|Trouville-sur-Mer
FR|FRTJX|Escautpont
FR|FRTL4|Sausset-les-Pins
FR|FRTLN|Toulon
FR|FRTLP|Gatteville-le-Phare
FR|FRTMG|Saint-Martin-la-Garenne
FR|FRTMN|Thun-Saint-Martin
FR|FRTON|Tonnay-Charente
FR|FRTOV|Tourlaville
FR|FRTPO|Trilport
FR|FRTQJ|Saint-Saturnin-d'Apt
FR|FRTR9|Tregunc
FR|FRTRE|Treguier
FR|FRTRI|Trignac
FR|FRTTG|Teteghem
FR|FRTTU|Ile-Tudy
FR|FRTUA|Saint-Usage
FR|FRTUU|Toucy
FR|FRTVL|Thionville
FR|FRTWA|Ares
FR|FRTXM|Mulcent
FR|FRTZZ|Ternay
FR|FRUBS|Saubusse
FR|FRUCL|Pleumeleuc
FR|FRUCM|L'Eguille
FR|FRUCS|Saint-Urcisse
FR|FRUDP|Camp-du-Castellet
FR|FRUEU|Gueux
FR|FRUFF|Cuffies
FR|FRUFN|Buffon
FR|FRUGV|Bougival
FR|FRUIM|Guimaec
FR|FRUIP|Quimper
FR|FRUJI|Saint-Gonnery
FR|FRUJJ|Saint-Satur
FR|FRUJK|Monnieres, FR UJK
FR|FRUJQ|Saint-Sauveur-de-Meilhan
FR|FRUJY|Pouilly
FR|FRULP|Mareuil-le-Port
FR|FRUMX|Mareuil-les-Meaux
FR|FRUNL|Cauneille
FR|FRUNS|Guines
FR|FRUQJ|Saint-Seuri-de-Bourg
FR|FRURO|Rouen
FR|FRUSJ|Mus
FR|FRUSU|Vulaines-sur-Seine
FR|FRUTE|Leucate
FR|FRUTI|Ecutigny
FR|FRUUC|Bruch
FR|FRUUO|Boursault
FR|FRUVI|Guerville
FR|FRUVJ|Mauves
FR|FRUVV|Tessy-sur-Vire
FR|FRUXE|Joigny
FR|FRUXL|Carlux
FR|FRUYO|Butry-sur-Oise
FR|FRV33|Villeneuve-de-Blaye
FR|FRV88|Charmes
FR|FRVA5|Saint-Vallier
FR|FRVAF|Valence
FR|FRVAL|Valenciennes
FR|FRVAU|Vallauris
FR|FRVC4|Villers-sous-Chatillon
FR|FRVCS|Carnas
FR|FRVEJ|Verjux
FR|FRVEO|Vernaison
FR|FRVEY|Clairvaux-d'Aveyron
FR|FRVFG|Romeny-sur-Marne
FR|FRVFM|Villefranche-sur-Mer
FR|FRVGE|Villegusien-le-Lac
FR|FRVH4|Crezancy-en-Sancerre
FR|FRVHM|Vendenheim
FR|FRVIG|Saint-Thibault-des-Vignes
FR|FRVIY|Vincey
FR|FRVJE|Murviel
FR|FRVL4|Verin
FR|FRVM5|Verneuil
FR|FRVM6|Le Vivier-sur-Mer
FR|FRVNE|Vannes
FR|FRVNR|Saint-Vallerin
FR|FRVNZ|Vernizy
FR|FRVQR|Veron
FR|FRVR4|Veules-les-Roses
FR|FRVR5|Villerville
FR|FRVRD|Verdun
FR|FRVRU|Ver-sur-Mer
FR|FRVSQ|Varesnes
FR|FRVSS|Villefranche-sur-Saone
FR|FRVTI|Saint-Valentin
FR|FRVTM|Venteuil
FR|FRVUX|Villenauxe
FR|FRVVL|Villeneuve-les-Avignon
FR|FRW2C|Novillars
FR|FRWBY|Bayon-sur-Gironde
FR|FRWIK|Roquecourbe
FR|FRWMN|Blienschwiller
FR|FRWNT|Warneton, FR
FR|FRWQA|Mezoargues
FR|FRWTT|Watten
FR|FRWWW|Mirepeisset
FR|FRX28|Saint-Pierre-de-Manneville
FR|FRXAN|Anse
FR|FRXCB|Corcelles-en-Beaujolais
FR|FRXCS|Saint-Vaize
FR|FRXDH|Saint-Leger-sur-Dheune
FR|FRXER|Port-Sainte-Marie
FR|FRXEU|Buxeuil
FR|FRXGL|Saint-Gilles, FR XGL
FR|FRXGV|Saint-Gilles-Croix-de-Vie
FR|FRXLG|Lignorelles
FR|FRXLZ|Civrac-de-Blaye
FR|FRXRG|Muro
FR|FRXRY|Luneray
FR|FRXSW|Vonges
FR|FRXVF|Monestier
FR|FRXVY|Noyen-sur-Seine
FR|FRXXD|Ravigny
FR|FRXYR|Tracy-sur-Loire
FR|FRY78|Hardricourt
FR|FRYAN|Junay
FR|FRYEN|Creney-pres-Troyes
FR|FRYGP|Rogny-les-Sept-Ecluses
FR|FRYJK|Ponteilla
FR|FRYMS|Ambly-sur-Meuse
FR|FRYNE|La Seyne-sur-Mer
FR|FRYNR|Sanary-sur-Mer
FR|FRYSM|Sorcy-Saint-Martin
FR|FRYSO|Fleurey-sur-Ouche
FR|FRYSU|Seyssuel
FR|FRYUJ|Pouillenay
FR|FRYUP|Monguilhem
FR|FRYUS|Mouy-sur-Seine
FR|FRYVG|Blagny-sur-Vingeanne
FR|FRYXA|Chailly-sur-Armancon
FR|FRYYO|Yport
FR|FRZAN|Saint-Genis-de-Saintonge
FR|FRZCY|Luzancy
FR|FRZEV|Plozevet
FR|FRZFB|Saint-Florent
FR|FRZHA|Rochefort-du-Gard
FR|FRZIC|Pouldreuzic
FR|FRZLE|Azille
FR|FRZLJ|Pouzilhac
FR|FRZLL|Corcelles-les-Arts
FR|FRZMB|Caromb
FR|FRZMM|Cormeilles
FR|FRZMY|Cormeray
FR|FRZNN|Corconne
FR|FRZOG|Ronchin
FR|FRZPP|Denee
FR|FRZT7|Collorgues
FR|FRZTW|Bram
FR|FRZUI|Buzet-sur-Baise
FR|FRZXC|Camplong-d'Aude
FR|FRZXD|Pougny
FR|FRZXH|Pontlevoy
FR|FRZXN|Monein
FR|FRZYL|Lazenay
FR|FRZZU|Carnoules
GA|GACCB|Cocobeach
GA|GACLZ|Cap Lopez
GA|GAEKU|Equata
GA|GAGAX|Gamba
GA|GALBV|Libreville
GA|GALUC|Lucina
GA|GAMBY|M'bya Terminal
GA|GANYA|Nyanga
GA|GAOGU|Oguandjo Terminal
GA|GAOWE|Owendo
GA|GAPOG|Port Gentil
GB|GB7TR|Norton, GB
GB|GBABA|Aberaeron
GB|GBABD|Aberdeen, GB
GB|GBABF|Aberdyfi (Aberdovey)
GB|GBABJ|Saint Abbs
GB|GBABS|Aber Soch (Abersoch)
GB|GBABV|Aberdovey
GB|GBABW|Barmouth (Abermaw)
GB|GBACA|Acharacle
GB|GBACB|Back
GB|GBACE|Achiltibuie
GB|GBACV|Cove (Aberdeen)
GB|GBADF|Ardfern
GB|GBADK|Ardkeen
GB|GBADM|Aird Mhor (Ardmhor)
GB|GBADR|Aberdaron
GB|GBAEE|Abergele
GB|GBAEN|Salen
GB|GBAET|Ardentinny
GB|GBAEW|Hanwell
GB|GBAFW|Aberffraw
GB|GBAGL|Ardglass
GB|GBAGO|Arinagour
GB|GBAGU|Ardgour
GB|GBAHN|Achnacroish
GB|GBAIS|St Agnes
GB|GBAIT|Aith
GB|GBAKL|Auckengill
GB|GBALB|Aldeburgh
GB|GBALI|Arlington
GB|GBALL|Alloa
GB|GBALM|Alnmouth
GB|GBALP|Althorpe
GB|GBAMB|Amble
GB|GBAMD|Armadale, Isle of Skye
GB|GBAMH|Ardmaleish
GB|GBAML|Ambleside
GB|GBAMN|Ardnamurchan
GB|GBAMR|Aird Ma Ruibhe
GB|GBAMW|Amlwch
GB|GBANA|Anasuria
GB|GBANG|Annalong
GB|GBANN|Annan
GB|GBANO|Road Town
GB|GBANS|Anstruther
GB|GBAOL|Abbotsley
GB|GBAOT|Abbotsbury
GB|GBAPI|Appin
GB|GBAPP|Appledore
GB|GBAPS|Applecross, GB
GB|GBAQW|Longsight
GB|GBARB|Arbroath
GB|GBARC|Abercastle
GB|GBARD|Ardrossan, GB
GB|GBARG|Arisaig
GB|GBARP|West Harptree
GB|GBARV|Ardveenish
GB|GBASA|Saint-Anne's-on-Sea
GB|GBASG|Ardrishaig
GB|GBATS|Sleat
GB|GBAUL|Aultbea
GB|GBAVC|Avoch
GB|GBAVL|Alveley
GB|GBAVO|Avonmouth
GB|GBAXO|Axmouth
GB|GBAYD|Aberdour
GB|GBAYR|Ayr
GB|GBAYW|Aberystwyth
GB|GBBAD|Barry Dock
GB|GBBAN|Bangor, GB
GB|GBBAW|Baltic Wharf
GB|GBBAZ|Barton on Sea
GB|GBBBB|Breaston
GB|GBBBE|Branscombe
GB|GBBBK|Burton Bradstock
GB|GBBBN|Balbriggan, GB
GB|GBBBP|Bembridge
GB|GBBBX|Barnstone
GB|GBBCE|Barcaldine
GB|GBBCH|Bruichladdich
GB|GBBCR|Buck's Cross
GB|GBBCS|Brancaster Staithe
GB|GBBD2|Bedhampton
GB|GBBDA|Birkdale
GB|GBBDB|Barnoldby le Beck
GB|GBBDF|Broadford, Isle of Skye
GB|GBBDI|Brodick, Isle of Arran
GB|GBBDT|Broadstairs
GB|GBBDX|Baldirton
GB|GBBDZ|Bardsea
GB|GBBE2|Bubwith
GB|GBBEH|Berry Head
GB|GBBEL|Belfast, GB
GB|GBBFB|Braefoot Bay
GB|GBBFE|Brierfield
GB|GBBFF|Banff
GB|GBBFO|Bodffordd
GB|GBBFP|Blackford
GB|GBBFU|Broughton In Furness
GB|GBBFY|Briton Ferry
GB|GBBGY|Bingley
GB|GBBHB|Ballyhalbert
GB|GBBHJ|Bramshall
GB|GBBHK|Bromborough
GB|GBBHR|Barrow-upon-Humber
GB|GBBHW|Billingham
GB|GBBID|Bideford
GB|GBBIF|Barrow in Furness
GB|GBBIK|Briston
GB|GBBIP|Bishop Auckland
GB|GBBKC|Backaland, Eday
GB|GBBKD|Buckden, GB
GB|GBBKS|Blackness
GB|GBBLB|Blackburn
GB|GBBLC|Blakeney
GB|GBBLI|Balintore
GB|GBBLJ|Blairmore
GB|GBBLK|Blackpool
GB|GBBLR|Ballylumford
GB|GBBLS|Brightlingsea
GB|GBBLT|Bolton
GB|GBBLU|Beaulieu
GB|GBBLY|Blyth, GB
GB|GBBLZ|Barlborough
GB|GBBMC|Balmacara
GB|GBBMO|Burnmouth
GB|GBBMR|Beaumaris
GB|GBBMT|Belmont, Unst
GB|GBBMU|Barmouth
GB|GBBMX|Boulmer
GB|GBBNB|Bunnahabhain
GB|GBBND|Barnstaple
GB|GBBNG|Bangor, GB BNG
GB|GBBNH|Barton upon Humber
GB|GBBNR|Ballantrae
GB|GBBNX|Blackwell
GB|GBBOC|Burnham on Crouch
GB|GBBOE|Bootle
GB|GBBOH|Bournemouth
GB|GBBOL|Botley
GB|GBBON|Bo'ness
GB|GBBOS|Boston, GB
GB|GBBOT|Borth-y-Gest
GB|GBBOW|Bowling
GB|GBBPE|Broadmoor
GB|GBBPT|Burry Port
GB|GBBQQ|Bickington
GB|GBBQX|Beadnell
GB|GBBRF|Bradford
GB|GBBRJ|Brora
GB|GBBRK|Birkenhead
GB|GBBRN|Burnley
GB|GBBRP|Bridport, GB
GB|GBBRR|Barra, GB
GB|GBBRS|Bristol
GB|GBBRT|Bridlington
GB|GBBRU|Bruray, Out Skerries
GB|GBBRW|Bridgwater
GB|GBBRX|Brixham
GB|GBBSC|Boscastle
GB|GBBSH|Brighton
GB|GBBSI|Bognor Regis
GB|GBBSL|Bosley
GB|GBBSM|Bourton
GB|GBBSN|Baltasound
GB|GBBSS|Borrowstowness
GB|GBBSX|Beesands
GB|GBBSY|Barnsley
GB|GBBTK|Bedstone
GB|GBBTL|Burntisland
GB|GBBTZ|Butterwick
GB|GBBUA|Budleigh Salterton
GB|GBBUC|Buckie
GB|GBBUD|Bude
GB|GBBUF|Burray
GB|GBBUH|Burghead
GB|GBBUO|Barrow On Soar
GB|GBBUS|Burton upon Stather
GB|GBBUY|Bury
GB|GBBVO|Burravoe
GB|GBBVR|Balvicar
GB|GBBWC|Burwick
GB|GBBWK|Berwick-upon-Tweed
GB|GBBWM|Bray
GB|GBBWR|Burrow
GB|GBBWU|Barrow upon Trent
GB|GBBWV|Budock Water
GB|GBBWX|Brettenham
GB|GBBXB|Bexhill
GB|GBBXF|Bassingham
GB|GBBXS|Brighstone
GB|GBBXT|Brotton
GB|GBBXX|Beer
GB|GBBYI|Brynsiencyn
GB|GBBYN|Broadmayne
GB|GBBYP|Ballintoy
GB|GBBZR|Bryher
GB|GBBZT|Broughton
GB|GBC5T|Cardington
GB|GBCAA|Caldecote
GB|GBCAB|Carbost
GB|GBCAF|Collafirth
GB|GBCAG|Ceann a Gharaidh, Eriskay
GB|GBCAH|Carnlough
GB|GBCAN|Canvey Island
GB|GBCAR|Cardigan (Aberteifi)
GB|GBCAU|Camusnagaul
GB|GBCAX|Carlisle, GB
GB|GBCBA|Castlebay
GB|GBCBE|Camber
GB|GBCBL|Cairnbulg
GB|GBCBM|Combe Martin
GB|GBCBO|Cranborne
GB|GBCBT|Campbeltown
GB|GBCBX|Baxenden
GB|GBCCC|Criccieth
GB|GBCCE|Catterline
GB|GBCCH|Christchurch
GB|GBCCL|Cape Cornwall
GB|GBCDF|Cardiff
GB|GBCDK|Chideock
GB|GBCEB|Cemaes Bay
GB|GBCEG|Chester, GB
GB|GBCEI|Ceinewydd (New Quay)
GB|GBCEL|Cellardyke
GB|GBCET|Carsethorn
GB|GBCFE|Crieff
GB|GBCFG|Carrickfergus
GB|GBCFM|Corfe Mullen
GB|GBCGB|Coldingham
GB|GBCGJ|Craighouse, Isle of Jura
GB|GBCGP|Cloghan Point/Carrickfergus
GB|GBCGT|Covent Garden
GB|GBCGY|Congresbury
GB|GBCGZ|Cadgwith
GB|GBCHD|Charleston, GB
GB|GBCHE|Mostyn
GB|GBCHF|Charlestown, GB
GB|GBCHJ|Charmouth
GB|GBCHR|Chorley
GB|GBCHT|Chepstow
GB|GBCII|Chillington
GB|GBCIS|Coniston, GB
GB|GBCIT|Collieston
GB|GBCKK|Crosskirk
GB|GBCKM|Cockermouth
GB|GBCKN|Culkein
GB|GBCKR|Chickerell
GB|GBCKS|Creeksea
GB|GBCLF|Cliffe
GB|GBCLJ|Claonaig
GB|GBCLM|Culkein/Drumbeg
GB|GBCLR|Coleraine
GB|GBCLS|Clacton-on-Sea
GB|GBCLY|Clydebank
GB|GBCMA|Cefn-Mawr
GB|GBCMD|Cramond
GB|GBCMP|Crombie
GB|GBCMS|Cumbrae Slip, Great Cumbrae
GB|GBCNA|Canna, Inner Hebrides
GB|GBCNC|Crinan
GB|GBCNM|Central Mainland (Shetland)
GB|GBCNP|Saint Catherine's Point
GB|GBCNU|Craignure
GB|GBCNV|Caernarfon
GB|GBCNX|Cawsand
GB|GBCNZ|Cockenzie
GB|GBCOL|Colchester
GB|GBCOQ|Connah's Quay
GB|GBCOR|Corpach
GB|GBCOV|Coverack
GB|GBCOW|Cowes
GB|GBCOY|Coryton
GB|GBCPD|Chapel Saint Leonards
GB|GBCQQ|Cockwood
GB|GBCQY|Connahs Quay
GB|GBCR5|Cropton
GB|GBCRA|Carradale
GB|GBCRJ|Crail
GB|GBCRN|Cromarty
GB|GBCRR|Cromer, GB
GB|GBCRT|Carrington
GB|GBCRV|Carlton Colville
GB|GBCRX|Craster
GB|GBCSC|Caister on Sea
GB|GBCSN|Garston, GB
GB|GBCSR|Chester, GB CSR
GB|GBCST|Chichester
GB|GBCSU|Cadishead
GB|GBCSW|Castletown, GB
GB|GBCTF|Castleford
GB|GBCTM|Chatham, GB
GB|GBCTP|Caythorpe
GB|GBCU8|Curbar
GB|GBCUA|Cuan Ferry, Seil
GB|GBCUB|Church Bay, Rathlin Island
GB|GBCUE|Cushendun
GB|GBCUJ|Cumbria
GB|GBCUM|Cumbraes
GB|GBCUN|Cullen
GB|GBCUR|Curlew
GB|GBCUS|Cushendall
GB|GBCUV|Cullivoe, Yell
GB|GBCVA|Colintraive
GB|GBCVE|Cove
GB|GBCVI|Cove (Leith)
GB|GBCVL|Clovelly, GB
GB|GBCVT|Coventry
GB|GBCVW|Convoys Wharf
GB|GBCWA|Conwy (Conway)
GB|GBCWH|West Chiltington
GB|GBCWN|Charlestown, GB CWN
GB|GBCYD|Clynderwen
GB|GBCYG|Claydon
GB|GBCYN|Cairnryan
GB|GBCYP|Clydeport
GB|GBCYY|Colwyn Bay (Bae Colwyn)
GB|GBCZV|Clunbury
GB|GBCZZ|Constantine
GB|GBDAG|Dagenham
GB|GBDAL|Dalton in Furness
GB|GBDBG|Ardbeg
GB|GBDBR|Dunbar
GB|GBDBY|Dulas Bay
GB|GBDDT|Durward Dauntless
GB|GBDEB|Denby
GB|GBDER|Dereham
GB|GBDET|Denton
GB|GBDEX|Deal
GB|GBDFD|Dartford
GB|GBDFN|Foston, GB
GB|GBDHD|Donaghadee
GB|GBDIG|Dalbeattie
GB|GBDIN|Dingle, GB
GB|GBDIW|Dingwall, GB
GB|GBDMB|Boddam
GB|GBDMO|Dromore
GB|GBDNE|Dunster
GB|GBDNF|Dunrossness and Fair Isle
GB|GBDNQ|Dean Quarry
GB|GBDNU|Dunoon
GB|GBDNW|Dunwich
GB|GBDOR|Ballydorn
GB|GBDOS|Dale Roads
GB|GBDRE|Dunure
GB|GBDRH|Durham
GB|GBDRL|Darlington
GB|GBDRX|Drax
GB|GBDS2|Daresbury
GB|GBDSK|Dunseverick
GB|GBDSS|Dungeness
GB|GBDTE|Dunstable
GB|GBDTF|Dunstaffnage
GB|GBDTM|Dartmouth
GB|GBDTN|Dunston
GB|GBDUC|Dunchurch
GB|GBDUE|Dunbeath
GB|GBDUM|Dumfries
GB|GBDUN|Dundee
GB|GBDUT|Drumintee
GB|GBDVN|Dunvegan
GB|GBDVP|Devonport, GB
GB|GBDVR|Dover
GB|GBDWI|Dalwhinnie
GB|GBDWL|Bradwell Waterside
GB|GBDWY|Dewsbury
GB|GBDXY|Derby, GB
GB|GBDYB|Dalgety Bay
GB|GBDYN|Ardyne
GB|GBDYS|Dysart
GB|GBEAA|Easdale, Seil
GB|GBEAM|Eastham
GB|GBEBO|Eastbourne
GB|GBECO|Earls Colne
GB|GBECS|Eccles
GB|GBEDI|Edinburgh
GB|GBEEN|Shobdon
GB|GBEER|Deerness
GB|GBEGI|Egilsay
GB|GBEGO|Elgol, Isle of Skye
GB|GBEHY|East Hyde
GB|GBEIL|Sheildaig
GB|GBEIN|Eling
GB|GBEKN|Eisken
GB|GBELB|Ellenabeich, Seil
GB|GBELI|Elie
GB|GBELL|Ellesmere Port
GB|GBELS|Elsham
GB|GBEME|East Mersea
GB|GBEMN|Hempton
GB|GBENB|Tenbury
GB|GBENH|Beenham
GB|GBENN|Pennan
GB|GBENT|Brent
GB|GBEON|Seaton
GB|GBERE|Stamford Bridge
GB|GBERI|Erith
GB|GBESD|Willesden
GB|GBESG|Easington
GB|GBESH|Shoreham-by-Sea
GB|GBESK|Eishken
GB|GBESS|Eshaness
GB|GBESW|East Wellow
GB|GBEVT|Evanton
GB|GBEWL|Elmswell
GB|GBEWT|East Wittering
GB|GBEXE|Exeter
GB|GBEXM|Exmouth, GB
GB|GBEYM|Eyemouth
GB|GBFAI|Fairisle
GB|GBFAL|Falmouth, GB
GB|GBFAS|Faslane
GB|GBFAV|Faversham
GB|GBFAW|Fawley
GB|GBFBH|Flamborough
GB|GBFBU|Fishbourne
GB|GBFDK|Fosdyke
GB|GBFEB|Ferrybridge, GB
GB|GBFEE|Fairlie
GB|GBFEI|Felbrigg
GB|GBFEO|Feolin Ferry
GB|GBFID|Findochty
GB|GBFIH|Fisherrow/Musselburgh
GB|GBFIN|Findhorn
GB|GBFIO|Fionnphort, Isle of Mull
GB|GBFIS|Fishguard
GB|GBFLE|Fleetwood
GB|GBFLH|Flotta
GB|GBFLK|Flookburgh
GB|GBFLN|Flaxton
GB|GBFLT|Farlington
GB|GBFLU|Flushing
GB|GBFLW|Flixborough
GB|GBFNH|Fishnish, Isle of Mull
GB|GBFNT|Finnart
GB|GBFNV|Foinaven
GB|GBFOI|Foindlemore - Loch Glendhu
GB|GBFOL|Folkestone
GB|GBFOR|Forth
GB|GBFOW|Frisby on the Wreake
GB|GBFOY|Fowey
GB|GBFRB|Fraserburgh
GB|GBFRD|Ferndale
GB|GBFRH|Fingringhoe
GB|GBFRI|Frinton-on-Sea
GB|GBFRM|Formby
GB|GBFRW|Freshwater, GB
GB|GBFRX|Ferrybridge, GB FRX
GB|GBFTI|The Forties
GB|GBFTR|Fortrose
GB|GBFUC|Waterfoot, GB
GB|GBFUR|Furnace
GB|GBFUU|Thurnscoe
GB|GBFWE|Freshwater East
GB|GBFWM|Fort William, GB
GB|GBFXT|Felixstowe
GB|GBFYD|Ferryside
GB|GBGAD|Garelochhead
GB|GBGAE|Graemsay
GB|GBGAI|Gainsborough
GB|GBGAR|Gairloch
GB|GBGAS|Galmisdale, Eigg
GB|GBGAT|Gateshead
GB|GBGAW|Gaerwen
GB|GBGBS|Goring-by-Sea
GB|GBGDB|Guardbridge
GB|GBGDN|Gardenstown
GB|GBGIG|Ardminish, Gigha Island
GB|GBGIL|Gillingham
GB|GBGIR|Girvan
GB|GBGIS|Garlieston
GB|GBGIV|Govilon
GB|GBGL9|Poulton
GB|GBGLA|Glenarm
GB|GBGLC|Glenluce
GB|GBGLD|Glasson Dock
GB|GBGLG|Glenuig
GB|GBGLH|Gareloch
GB|GBGLO|Gloucester, GB
GB|GBGLP|Golspie
GB|GBGLW|Glasgow
GB|GBGMA|Glenmallan
GB|GBGMY|Grimsay
GB|GBGNC|Greencastle, GB
GB|GBGNL|Glenelg
GB|GBGNQ|Gunthorpe
GB|GBGOA|Great Oakley
GB|GBGOO|Goole
GB|GBGOR|Gorran Haven
GB|GBGOS|Gosport, GB
GB|GBGOX|Goxhill, GB
GB|GBGRG|Grangemouth
GB|GBGRH|Great Harwood
GB|GBGRJ|Grovehurst Jetty/Sittingbourne
GB|GBGRK|Greenock, GB
GB|GBGRN|Granton
GB|GBGRO|Groomsport
GB|GBGRU|Grutness
GB|GBGRW|Grove Port
GB|GBGSA|Glensanda
GB|GBGSR|Aldersgate
GB|GBGSY|Grimsby
GB|GBGTN|Garston, GB GTN
GB|GBGTY|Great Yarmouth
GB|GBGUD|Gourdon
GB|GBGUR|Gourock
GB|GBGUT|Gutcher, Yell
GB|GBGUW|Gunness Wharf
GB|GBGVL|Gulval
GB|GBGVS|Gravesend
GB|GBGWG|Great Wakering
GB|GBGWK|Gweek
GB|GBGYL|Argyll
GB|GBGYS|Grays
GB|GBHA2|Ashley
GB|GBHAA|Harraby
GB|GBHAM|Hamble
GB|GBHAY|Hayle
GB|GBHBK|Hest Bank
GB|GBHDB|Hilton/Derby
GB|GBHDD|Howdendyke
GB|GBHDF|Huddersfield
GB|GBHDN|Haslingden
GB|GBHDR|Helford River
GB|GBHDS|Holland on Sea
GB|GBHEB|Hebburn
GB|GBHEQ|Heaton
GB|GBHGW|Hightown
GB|GBHGY|Hougharry and Loch Eport
GB|GBHHN|Holehaven
GB|GBHKI|Halkirk
GB|GBHLN|Helensburgh
GB|GBHLO|Holy Loch
GB|GBHLU|Hunslet/Leeds
GB|GBHLY|Holyhead
GB|GBHMA|Helmsdale
GB|GBHMV|Hamnavoe, Burra Isle
GB|GBHMY|Hemsby
GB|GBHNS|Hamars Ness, Fetlar
GB|GBHNT|Hunstanton
GB|GBHNU|Hainault
GB|GBHOJ|Howdon
GB|GBHOM|Holm
GB|GBHOP|Hopeman
GB|GBHOS|Hoswick
GB|GBHOV|Housa Voe, Papa Stour
GB|GBHP2|Greatham
GB|GBHPC|Hope Cove
GB|GBHPT|Hound Point
GB|GBHRF|Harefield
GB|GBHRL|Harlow
GB|GBHRN|Herne Bay
GB|GBHRW|Harwich
GB|GBHSE|Hessle/Hull
GB|GBHST|Hunterston
GB|GBHTA|Streatham
GB|GBHTG|Hastings, GB
GB|GBHTH|Hythe
GB|GBHTP|Hartlepool
GB|GBHTS|Whitehills
GB|GBHTT|Hetton
GB|GBHUL|Hull
GB|GBHUT|Houton
GB|GBHUX|Hutton
GB|GBHVO|Ham Voe, Foula
GB|GBHWV|Howwood
GB|GBHWZ|Hugh Town
GB|GBHXL|Goxhill, GB HXL
GB|GBHXX|Hedon
GB|GBHYG|Hayling Island
GB|GBHYI|Holy Island
GB|GBHYM|Heysham
GB|GBHYR|Heybridge
GB|GBIAY|Inverallochy
GB|GBICH|Inchture
GB|GBIFN|Shifnal
GB|GBIGG|Eigg
GB|GBIGM|Ingoldmells
GB|GBIGT|Ingatestone
GB|GBILF|Ilfracombe
GB|GBILL|Gills
GB|GBIMG|Islandmagee
GB|GBIMM|Immingham
GB|GBINK|Inverkeithing
GB|GBINR|Inverie
GB|GBINS|Instow
GB|GBINT|Wintringham
GB|GBINV|Inverness, GB
GB|GBIOG|Isle of Grain
GB|GBION|Baile Mor, Iona
GB|GBIOS|Isle of Sheppey
GB|GBIPS|Ipswich, GB
GB|GBIRB|Irby
GB|GBIRE|Leire
GB|GBIRV|Irvine, GB
GB|GBISA|Port Isaac
GB|GBISY|Islay
GB|GBITC|Itchenor
GB|GBIVG|Invergordon
GB|GBIVK|Inverkip
GB|GBIVR|Inveraray
GB|GBJAR|Jarrow
GB|GBJHV|Johnshaven
GB|GBJHW|Crown Dry-Dock
GB|GBJOG|John O'Groats
GB|GBJTB|Johnstonebridge
GB|GBJUR|Jura
GB|GBKAL|Kallin (Ceallan), Isle of Grimsay
GB|GBKBE|Kinlochbervie
GB|GBKBK|Burstwick
GB|GBKBT|Kirkcudbright
GB|GBKCG|Kennacraig
GB|GBKCN|Kircubbin
GB|GBKDE|Kincardine
GB|GBKEA|Keadby
GB|GBKEI|Keighley
GB|GBKES|Keiss
GB|GBKET|Kettletoft, Sanday
GB|GBKEV|Keyhaven
GB|GBKGH|Killingholme
GB|GBKHA|Thakeham
GB|GBKHN|Kinghorn
GB|GBKIB|Kingsbridge
GB|GBKIC|Kilcreggan
GB|GBKIH|Kirkham
GB|GBKIM|Kimmeridge
GB|GBKIO|Killough
GB|GBKIP|Kippford
GB|GBKIS|Kishorn
GB|GBKKD|Kirkcaldy
GB|GBKKH|Kirkheaton
GB|GBKKL|Kirkby Lonsdale
GB|GBKKN|Kirkconnel
GB|GBKLK|Kilkeel
GB|GBKLN|King's Lynn
GB|GBKLR|Kilroot
GB|GBKLY|Kilgetty
GB|GBKMI|Kemsing
GB|GBKNC|Kinlochleven
GB|GBKNK|Kingsnorth
GB|GBKOA|Kilchoan
GB|GBKOH|Kinloch, Rum
GB|GBKRM|Kirtomy
GB|GBKSF|Knutsford
GB|GBKTT|Ketteringham
GB|GBKWE|Kingswear
GB|GBKWH|Hatston
GB|GBKWL|Kirkwall
GB|GBKYE|Kyles of Bute
GB|GBKYH|Killyleagh
GB|GBKYL|Kyle of Lochalsh
GB|GBKYN|Kyleakin
GB|GBKYU|Kylesku
GB|GBLAB|Llanaber
GB|GBLAH|Lamlash
GB|GBLAN|Lancaster, GB
GB|GBLAO|Landore
GB|GBLAR|Larne
GB|GBLAV|Lavenham
GB|GBLAX|Laxo
GB|GBLBA|Leeds
GB|GBLBD|Lochboisdale (Loch Baghasdail), South Uist
GB|GBLBE|Loch Buie (Mull)
GB|GBLBH|Lamb Head
GB|GBLCA|Lochawe
GB|GBLCC|Loch Carnan
GB|GBLCD|Loch Torridon
GB|GBLCG|Loch Long
GB|GBLCM|Lytchett Minster
GB|GBLCN|Lincoln
GB|GBLCR|Lochcarron
GB|GBLCS|Leicester
GB|GBLDC|Ladock
GB|GBLDO|Llandudno
GB|GBLDS|Saint Leonards-on-Sea
GB|GBLDV|Llandovery
GB|GBLDY|Londonderry
GB|GBLEA|Long Eaton
GB|GBLEI|Leith
GB|GBLEQ|Land's End
GB|GBLER|Lerwick
GB|GBLEW|Edgeware
GB|GBLFF|Llansteffan
GB|GBLGO|Largo
GB|GBLGP|London Gateway Port
GB|GBLGS|Largs
GB|GBLHE|Limehouse
GB|GBLHO|Longhope, Hoy
GB|GBLHP|Longhope
GB|GBLHS|Loch Striven
GB|GBLHT|Little Hulton
GB|GBLHV|Little Haven
GB|GBLIB|Liverpool Bay Terminal
GB|GBLIF|Foston, GB LIF
GB|GBLIT|Littlehampton
GB|GBLIV|Liverpool, GB
GB|GBLL3|Lullington
GB|GBLLD|Llanddulas
GB|GBLLN|Llanelli
GB|GBLLO|Llanon
GB|GBLLS|Llanstephan
GB|GBLLU|Littlebourne
GB|GBLLZ|Llanidloes
GB|GBLMA|Lochmaddy
GB|GBLMK|Limekilns
GB|GBLMN|Ballymartin
GB|GBLMT|Llansamlet
GB|GBLNA|Lochearnhead
GB|GBLND|Llandow
GB|GBLNG|Llangadog
GB|GBLNL|Llangollen
GB|GBLNM|Lynmouth
GB|GBLOE|Looe
GB|GBLOK|Little Oakley
GB|GBLOL|Lochaline
GB|GBLON|London
GB|GBLOS|Leigh-on-Sea
GB|GBLOU|Loughborough
GB|GBLOV|Lochinver
GB|GBLOW|Lowestoft
GB|GBLOY|Walls
GB|GBLOZ|Lode
GB|GBLRG|Lairg
GB|GBLRP|Loch Ryan Pt
GB|GBLRZ|Lochranza, Isle of Arran
GB|GBLSC|Loch Scridain (Isle Mull)
GB|GBLSH|Langstone
GB|GBLSM|Lismore Island
GB|GBLSS|Lossiemouth
GB|GBLTD|Bolt Head
GB|GBLTL|Littlebrook
GB|GBLTP|London Thamesport
GB|GBLTS|Loth, Sanday
GB|GBLUG|Lugton
GB|GBLUI|South Cuan, Luing
GB|GBLUL|Lulworth Camp
GB|GBLUX|Luxulyan
GB|GBLVK|Levenwick
GB|GBLVR|Leverburgh, Harris
GB|GBLWC|Lulworth Cove
GB|GBLWL|Latheronwheel
GB|GBLWT|West Thurrock
GB|GBLXG|Luxborough
GB|GBLXY|Loxley
GB|GBLYB|Lybster
GB|GBLYD|Lydney
GB|GBLYL|Leyland
GB|GBLYM|Lymington
GB|GBLYR|Lyme Regis
GB|GBLYS|Lyness
GB|GBLYT|Lynton
GB|GBLYW|Ballywalter
GB|GBM89|Miserden
GB|GBMAI|Maidens
GB|GBMAL|Maldon
GB|GBMAW|Marchwood
GB|GBMBT|Market Bosworth
GB|GBMCD|Macduff
GB|GBMCL|Macclesfield
GB|GBMDE|Bramdean
GB|GBMDI|Ardwick
GB|GBMDL|Middleham
GB|GBMDW|Middlewich
GB|GBMEB|Menai Bridge
GB|GBMED|Med
GB|GBMES|Medstead
GB|GBMFN|Morfa Nefyn
GB|GBMFS|Milford-on-Sea
GB|GBMFY|Meikle Ferry
GB|GBMGH|Maghera, GB
GB|GBMGO|Magheramorne
GB|GBMGP|Magilligan Point Ferry Terminal, Lough Foyle
GB|GBMGT|Margate
GB|GBMHD|Minehead
GB|GBMHJ|Meppershall
GB|GBMHT|Martlesham Heath
GB|GBMID|Middlesbrough
GB|GBMIS|Mistley
GB|GBMLF|Milford Haven
GB|GBMLG|Mallaig
GB|GBMLI|Mullion
GB|GBMLM|Millom
GB|GBMLP|Millport, Great Cumbrae
GB|GBMML|Melmerby
GB|GBMMR|Mossmoran
GB|GBMNC|Manchester, GB
GB|GBMNS|Moaness, Hoy
GB|GBMON|Montrose
GB|GBMRB|Maryfield, Bressay
GB|GBMRR|Moelfre Roads
GB|GBMRS|Morston
GB|GBMRY|Maryport
GB|GBMSC|Manchester Ship Canal, Salford
GB|GBMSD|Maitresse Island
GB|GBMSH|Mousehole
GB|GBMSI|Great Massingham
GB|GBMTH|Methil
GB|GBMTP|Mablethorpe
GB|GBMUA|Muasdale
GB|GBMVC|Moreton Valence
GB|GBMVG|Mevagissey
GB|GBMYE|Mid Yell
GB|GBMYL|Mylor
GB|GBMYN|Maydown
GB|GBMYS|Maylandsea
GB|GBMYW|Maesycwmmer
GB|GBNAI|Nairn
GB|GBNAR|Arran
GB|GBNBC|Newbiggin by the Sea
GB|GBNBI|Nethy Bridge
GB|GBNBS|Newton by the Sea
GB|GBNBU|Newburgh
GB|GBNBW|North Berwick
GB|GBNCL|Newcastle upon Tyne
GB|GBNCN|Norton Canes
GB|GBNCS|Newcastle, GB
GB|GBNCY|Newcastle Emlyn
GB|GBNDY|Sanday
GB|GBNEA|Neath
GB|GBNEF|Nefyn
GB|GBNEH|Neap House
GB|GBNFC|North Finchley
GB|GBNFK|Hoverton
GB|GBNFR|Friden
GB|GBNFT|Northfleet
GB|GBNGG|Nigg
GB|GBNGI|Newbiggin
GB|GBNHC|North Cove
GB|GBNHO|New Holland
GB|GBNHS|North Harris
GB|GBNHV|Newhaven
GB|GBNLE|Thornley
GB|GBNLN|Nelson, GB
GB|GBNME|Northmavine
GB|GBNMT|North Marston
GB|GBNMY|Normans Bay
GB|GBNNR|Normanton le Heath
GB|GBNO2|Gretton
GB|GBNOH|North Haven, Fair Isle
GB|GBNOQ|North Queensferry
GB|GBNOT|Norton, GB NOT
GB|GBNPO|Newport, GB
GB|GBNPT|Newport, GB NPT
GB|GBNRB|Northbay
GB|GBNRF|North Ferriby
GB|GBNRM|North Walsham
GB|GBNRO|North Ronaldsay
GB|GBNRR|North Roe to Hillswick
GB|GBNRW|Norwich
GB|GBNRY|Newry
GB|GBNSA|Ness
GB|GBNSD|North Sunderland
GB|GBNSH|North Shields
GB|GBNSN|Neilston
GB|GBNSS|Thorpeness
GB|GBNTF|Newton Ferrers
GB|GBNTG|Nottingham
GB|GBNTH|Northwich
GB|GBNTL|North Lochs
GB|GBNTW|Nantwich
GB|GBNTZ|North Tawton
GB|GBNUI|North Uist
GB|GBNWF|Newhaven/Edinburgh
GB|GBNWK|Newark, GB
GB|GBNWN|Newtown, GB
GB|GBNY2|Buckden, GB NY2
GB|GBNYD|Neyland
GB|GBNYL|Newlyn
GB|GBOAK|Oakhamness
GB|GBOBA|Oban
GB|GBOBR|Oulton Broad
GB|GBOCH|Lochs
GB|GBODD|Oddsta, Fetlar
GB|GBODH|Oldham
GB|GBODL|Old Dalby
GB|GBODO|Old Dornie
GB|GBOGH|Brough, GB
GB|GBOHM|Bosham
GB|GBOHT|Shotts
GB|GBOKK|Old Kilpatrick
GB|GBOLL|Coll
GB|GBOOR|Buntingford
GB|GBOOT|Hooton
GB|GBORH|Orford
GB|GBORK|Orkney
GB|GBORR|Corran
GB|GBOTC|South Lochs
GB|GBOTR|Otternish, North Uist
GB|GBOWW|Oswaldtwistle
GB|GBOYL|Poyle
GB|GBPAD|Padstow, GB
GB|GBPAE|Pentraeth
GB|GBPAG|Paglesham
GB|GBPAK|Port Askaig
GB|GBPAL|Palnackie
GB|GBPAP|Port Appin
GB|GBPAR|Par
GB|GBPAT|Paddington, GB
GB|GBPBA|Portballintrae
GB|GBPBD|Pembridge
GB|GBPBM|Prenton/Birkenhead
GB|GBPCO|Porth Colmon
GB|GBPCW|Porthcawl
GB|GBPDD|Pen-Clawdd
GB|GBPDI|Port Dinorwic
GB|GBPDL|Pontardulais
GB|GBPED|Pembroke Dock
GB|GBPEG|Port Edgar
GB|GBPEM|Pembroke, GB
GB|GBPEN|Penzance
GB|GBPER|Perth, GB
GB|GBPFT|Purfleet
GB|GBPFY|Portaferry
GB|GBPGD|Portgordon
GB|GBPGG|Port Glasgow
GB|GBPGI|Porthgain
GB|GBPGV|Port Gaverne
GB|GBPHD|Peterhead
GB|GBPHV|Peacehaven
GB|GBPI7|Pitney
GB|GBPIE|Pierowall, Westray
GB|GBPKA|Portskerra
GB|GBPKD|Penkridge
GB|GBPKL|Pocklington
GB|GBPKN|Portknockie
GB|GBPKR|Pickering
GB|GBPLN|Port Ellen
GB|GBPLO|Plockton
GB|GBPLP|Polperro
GB|GBPLR|Polruan
GB|GBPLV|Porthleven
GB|GBPLY|Plymouth, GB
GB|GBPMD|Portmadoc
GB|GBPME|Portsmouth, GB
GB|GBPMK|Portmahomack
GB|GBPMM|Penmaenmawr
GB|GBPMR|Port Mor, Muck
GB|GBPMY|Pembrey
GB|GBPNA|Patna
GB|GBPNB|Penberth
GB|GBPNE|Pendeen
GB|GBPNG|Portnalong
GB|GBPNH|Penarth
GB|GBPNV|Portnahaven
GB|GBPOC|Port Clarence
GB|GBPOG|Port Logan
GB|GBPOH|Porthoustock
GB|GBPOI|Point, Island of Lismore
GB|GBPOO|Poole
GB|GBPOR|Porth
GB|GBPPE|Port Penrhyn
GB|GBPPG|Pipe Gate
GB|GBPPK|Portpatrick
GB|GBPPO|Saint Peter Port, GB
GB|GBPPW|Papa Westray
GB|GBPQT|Bishopsteignton
GB|GBPRE|Preston, GB
GB|GBPRJ|Portreath
GB|GBPRL|Portloe
GB|GBPRN|Portnaguran and Ness
GB|GBPRP|Portincaple
GB|GBPRT|Portree
GB|GBPRU|Portbury
GB|GBPRY|Penryn
GB|GBPRZ|Porlock
GB|GBPSB|Sutton Bridge
GB|GBPSC|Portscatho
GB|GBPSE|Port Seton
GB|GBPSM|Port Saint Mary, GB
GB|GBPST|Parkeston Quay
GB|GBPSU|Port Sunlight
GB|GBPSW|Portstewart
GB|GBPSY|Portsoy
GB|GBPTB|Port Talbot
GB|GBPTC|Pettycur
GB|GBPTD|Porthmadog
GB|GBPTG|Porthgwarra
GB|GBPTH|Portishead
GB|GBPTL|Portland, GB
GB|GBPTR|Portrush
GB|GBPTS|Portslade
GB|GBPTT|Partington
GB|GBPVD|Portavadie
GB|GBPVG|Portavogie
GB|GBPWE|Poolewe
GB|GBPWI|Port William
GB|GBPWL|Pwllheli
GB|GBPWM|Pittenweem
GB|GBQDL|Quedgeley
GB|GBQGT|Wallesbourne Hastings
GB|GBQUB|Queenborough
GB|GBQWR|Bishops Castle
GB|GBQZL|Clevedon
GB|GBRAP|Rapness, Westray
GB|GBRAS|Clachan, Raasay
GB|GBRAV|Ravensthorpe Dewsbury
GB|GBRAY|Rothesay, Isle of Bute
GB|GBRBB|Robin Hoods Bay
GB|GBRBD|Rawcliffe Bridge
GB|GBRBL|Erribol
GB|GBRCB|Rhu Coigach - Badluachrach
GB|GBRCD|Bracadale
GB|GBRCS|Rochester, GB
GB|GBRDA|Rossendale
GB|GBRDH|Rudh Re - Red Point
GB|GBRDN|Reading
GB|GBRDS|Reddish
GB|GBREA|Reay
GB|GBREB|Redcliff Bay
GB|GBRED|Red Bay, GB
GB|GBREJ|Rejerrah
GB|GBREM|Reedham
GB|GBREN|Renfrew
GB|GBRER|Redcar
GB|GBREV|Brevig, Barra
GB|GBRFD|Rochford
GB|GBRFR|Rock Ferry
GB|GBRGH|Brough, GB RGH
GB|GBRGL|Ravenglass
GB|GBRGN|Mid Glamorgan
GB|GBRHB|Rhubodach, Isle of Bute
GB|GBRHS|Rhos-on-Sea
GB|GBRHU|Rhu
GB|GBRHY|Rhyl
GB|GBRIC|Richborough
GB|GBRID|Ridham Dock
GB|GBRIE|Scourie
GB|GBRIG|Tendring
GB|GBRLG|Bar Light
GB|GBRLW|Carloway
GB|GBRMB|Ramsbottom
GB|GBRME|Rosemarkie
GB|GBRMG|Ramsgate
GB|GBRNE|Rhosneigr
GB|GBRNN|Bernera (N Uist)
GB|GBRNR|Bernera (Lewis)
GB|GBROC|Rock
GB|GBROR|Rostrevor
GB|GBROU|Rousay
GB|GBROW|Rowhedge
GB|GBROY|Rosyth
GB|GBRPH|Reepham
GB|GBRRB|Garrabost
GB|GBRRD|River Dart
GB|GBRRO|Carron
GB|GBRRR|Eardiston
GB|GBRSB|Birsay
GB|GBRSH|Rosneath
GB|GBRSL|Thundersley
GB|GBRST|Breasclete
GB|GBRSY|Ramsey, GB
GB|GBRTH|Rotherham
GB|GBRTL|Port Erroll
GB|GBRTY|Rosehearty
GB|GBRUM|Ruan Minor
GB|GBRUN|Runcorn
GB|GBRVF|River Fowey
GB|GBRWS|Wetheringsett
GB|GBRYD|Ryde
GB|GBRYE|Rye, GB
GB|GBRYL|Reynoldston
GB|GBSAA|Southend-on-Sea
GB|GBSAD|Sandford
GB|GBSAG|Saint Agnes
GB|GBSAI|Shanklin
GB|GBSAU|Saundersfoot
GB|GBSAV|Stratford-upon-Avon
GB|GBSBA|Stapleford Abbots
GB|GBSBI|Stowbridge
GB|GBSCA|Scarborough
GB|GBSCB|Salcombe
GB|GBSCC|Scalpay, Outer Hebridies
GB|GBSCF|Scapa
GB|GBSCG|Scalasaig, Colonsay
GB|GBSCH|Stockinish
GB|GBSCM|Saint Combs and Charleston
GB|GBSCN|Scarinish, Tiree
GB|GBSCO|Sconser, Isle of Skye
GB|GBSCP|Scunthorpe
GB|GBSCR|Scrabster
GB|GBSCT|Stockton, GB
GB|GBSDL|Snodland
GB|GBSDM|Sidmouth
GB|GBSDO|Sandown
GB|GBSDQ|Sheldon, GB
GB|GBSDS|Sandside
GB|GBSDT|Bradstone
GB|GBSDW|Sandwich
GB|GBSEA|Seaham
GB|GBSEC|Southend Argyll
GB|GBSED|Salt End
GB|GBSEF|Seaforth
GB|GBSES|Sidlesham
GB|GBSEZ|Sheen
GB|GBSF5|Scarcliffe
GB|GBSFK|Scarfskerry
GB|GBSFR|Seaford
GB|GBSFU|Stuartfield
GB|GBSFW|Scapa Flow
GB|GBSFY|Salford
GB|GBSGC|Badminton
GB|GBSGM|Sheringham
GB|GBSGP|Saint Margaret's Hope
GB|GBSGT|Stillington
GB|GBSHE|Sheffield
GB|GBSHG|South Hayling
GB|GBSHK|Southwick
GB|GBSHN|Shandon
GB|GBSHO|Shoreham
GB|GBSHS|Sheerness
GB|GBSHT|Shotton
GB|GBSHU|Seahouses
GB|GBSHV|Shell Haven
GB|GBSHX|Shieldaig
GB|GBSHY|Saint Helens, GB
GB|GBSID|Snape Bridge
GB|GBSIL|Silloth
GB|GBSJJ|Small Heath
GB|GBSJL|Strangford
GB|GBSJU|Saint Just
GB|GBSJY|Studland
GB|GBSKE|Skegness
GB|GBSKR|Skerray
GB|GBSKV|Saint Keverne
GB|GBSKZ|Skeld
GB|GBSLB|Selby, GB
GB|GBSLC|Saltcoats
GB|GBSLV|Solva (Solfach)
GB|GBSMA|Saint Marys Bay
GB|GBSMC|Saint Monance (Saint Monans)
GB|GBSMH|Saint Margaret's Hope, South Ronaldsay
GB|GBSMM|Saint Michael's Mount
GB|GBSMP|Saint Sampson (Golant)
GB|GBSMU|Summercourt
GB|GBSMV|Saint Mawes
GB|GBSMW|Simonswood
GB|GBSNC|Sennen Cove
GB|GBSND|Southend
GB|GBSNJ|Sand, GB
GB|GBSNK|Sandness
GB|GBSNS|Stromness
GB|GBSNV|Saint Minver
GB|GBSNW|St Andrews
GB|GBSOA|Stroma
GB|GBSOQ|South Queensferry
GB|GBSOT|Stoke on Trent
GB|GBSOU|Southampton, GB
GB|GBSOW|Stanlow
GB|GBSPI|Sandhaven and Pitullie
GB|GBSPQ|Stackpole Quay
GB|GBSPT|Sompting
GB|GBSPY|Shapinsay
GB|GBSQK|Saint Martins
GB|GBSRC|Strathcarron
GB|GBSRH|Strathaird
GB|GBSRI|Stalbridge
GB|GBSRQ|Southerness
GB|GBSRT|Southport
GB|GBSRX|Sark
GB|GBSRY|South Ronaldsay
GB|GBSRZ|Strete
GB|GBSSH|South Shields
GB|GBSSK|Shiskine
GB|GBSSS|Sharpness
GB|GBSSY|Selsey
GB|GBST2|Stechford
GB|GBSTH|Salthouse
GB|GBSTO|Stornoway
GB|GBSTQ|Saint Quivox
GB|GBSTR|Stranraer
GB|GBSTT|Stockton-on-Tees
GB|GBSTZ|Staithes
GB|GBSUH|Spurn Head
GB|GBSUL|Sullom Voe
GB|GBSUN|Sunderland
GB|GBSUT|South Arne
GB|GBSVI|Sevington
GB|GBSVN|Stonehaven
GB|GBSVS|Saint David's
GB|GBSVT|Silvertown
GB|GBSVW|Seaview, GB
GB|GBSVZ|Saint Mary's, GB
GB|GBSWA|Swansea
GB|GBSWC|Sandwick
GB|GBSWD|Southwold
GB|GBSWE|Swanage
GB|GBSWN|Swinton
GB|GBSWY|Scalloway
GB|GBSXE|Staxigoe
GB|GBSYL|Shinness
GB|GBSYM|Symbister
GB|GBSYR|Stourton/Leeds
GB|GBSYY|Steynton
GB|GBSZB|Sizewell Beach
GB|GBSZC|Saint Clement, GB
GB|GBSZT|Snizort
GB|GBTAB|Tarbert,Harris
GB|GBTAD|Taddiport
GB|GBTAI|Tayinloan
GB|GBTAM|Tameside
GB|GBTAR|Tarbert, Loch Fyne
GB|GBTAY|Tayport
GB|GBTBN|Toberonochy
GB|GBTBR|Saint Brelade
GB|GBTBY|Torbay/Paignton
GB|GBTDI|Tudweiliog
GB|GBTED|Stanstead
GB|GBTEE|Teesport
GB|GBTEN|Tenby (Dinbych-y-pysgod)
GB|GBTEZ|Talbot Green
GB|GBTFO|Tilford
GB|GBTFR|Trefforest
GB|GBTFT|Toft Shetland
GB|GBTGU|Tongue
GB|GBTHM|Topsham
GB|GBTHP|Thamesport
GB|GBTHR|Thurso
GB|GBTHS|Thames Haven
GB|GBTHT|South Uist and Eriskay
GB|GBTIG|Tighnabruaich
GB|GBTIL|Tilbury
GB|GBTLD|Shetland
GB|GBTLE|Saint Helens, GB TLE
GB|GBTLI|Tayvallich
GB|GBTLN|Talmine
GB|GBTND|Standlake
GB|GBTNG|Tingwall Orkney
GB|GBTNM|Teignmouth
GB|GBTNN|Hilton, GB
GB|GBTNR|Saint Helier, GB
GB|GBTOB|Tobermory
GB|GBTOL|Tollesbury
GB|GBTOR|Torquay
GB|GBTPB|Thorpe Bay
GB|GBTPO|Torpoint
GB|GBTRA|Tranmere
GB|GBTRD|Torridon
GB|GBTRL|Thornhill, GB
GB|GBTRN|Troon
GB|GBTRO|Trefor
GB|GBTRR|Trearddur
GB|GBTRS|South Harris
GB|GBTRU|Truro
GB|GBTSO|Tresco
GB|GBTTL|Tetney Terminal
GB|GBTVD|Tividale
GB|GBTWL|Tingwall
GB|GBTYD|Tyddewi (St David's)
GB|GBTYM|Tynemouth
GB|GBTYN|Tyne
GB|GBUCN|Buchan
GB|GBUEN|Saint Ouen
GB|GBUFY|Upper Froyle
GB|GBUGH|Billingborough
GB|GBUIG|Uig
GB|GBULF|Ulva Ferry
GB|GBULL|Ullapool
GB|GBULS|Ulsta, Yell
GB|GBUNS|Bunessan
GB|GBUPH|Upholland
GB|GBUPI|Uppingham
GB|GBUPR|Upnor
GB|GBURT|Sturton by Stow
GB|GBUTS|Stromeferry
GB|GBUYE|Uyeasound, Unst
GB|GBVEN|Ventnor
GB|GBVGI|Varg field
GB|GBVID|Vidlin
GB|GBVOE|Voe
GB|GBVVE|Belgrave
GB|GBWAB|Wadebridge
GB|GBWAF|Watford
GB|GBWAT|Watchet
GB|GBWAX|West Auckland
GB|GBWBF|West Burrafirth
GB|GBWBY|Wembley
GB|GBWCB|Whitcombe
GB|GBWDN|Widnes
GB|GBWEX|Withernsea
GB|GBWEY|Weymouth, GB
GB|GBWFD|Wakefield
GB|GBWFT|Waterfoot, GB WFT
GB|GBWGD|West Grinstead
GB|GBWGN|Wigan
GB|GBWGW|Walsgrave on Sowe
GB|GBWHB|Whitebooth Roads
GB|GBWHE|Whitehead
GB|GBWHH|Isle of Whithorn
GB|GBWHL|Whitehall Village, Stronsay
GB|GBWHV|Whitehaven
GB|GBWIC|Wick Caithness
GB|GBWIG|Wigtown
GB|GBWIS|Wisbech
GB|GBWIV|Wivenhoe
GB|GBWJH|Blewbury
GB|GBWKI|West Kirby
GB|GBWKM|Wickham
GB|GBWKO|Warkworth
GB|GBWL2|Willingham
GB|GBWLA|Wallasea
GB|GBWLG|Whaligoe
GB|GBWLK|Walker
GB|GBWLS|Wells
GB|GBWLZ|Walls Shetland
GB|GBWMB|Wemyss Bay
GB|GBWMD|West Mainland
GB|GBWMF|Walmer
GB|GBWMS|West Mersea
GB|GBWND|Warndon
GB|GBWNL|Whinnyfold
GB|GBWNS|Wells-next-the-Sea
GB|GBWNZ|Walton-on-the-Naze
GB|GBWOL|North Woolwich
GB|GBWOR|Workington
GB|GBWOT|Worthing
GB|GBWPT|Warrenpoint
GB|GBWRB|West Loch Tarbert
GB|GBWRE|Wardle
GB|GBWRH|Wareham
GB|GBWRN|Warrington
GB|GBWRY|Westray
GB|GBWSM|Weston-Super-Mare
GB|GBWSP|Weston Point
GB|GBWTB|Whitby, GB
GB|GBWTE|Westerleigh
GB|GBWTS|Whitstable
GB|GBWTW|Wallsend
GB|GBWUF|Wolvey
GB|GBWWE|West Wemyss
GB|GBWWL|Gowdall
GB|GBWWW|Hutton Cranswick
GB|GBWXW|Westgate
GB|GBWYC|Wychbold
GB|GBWYK|Wyke Regis
GB|GBWYR|Wyre
GB|GBWYS|Westbury on Severn
GB|GBWYX|West Bay
GB|GBXSS|Seal Sands
GB|GBYAP|Yapton
GB|GBYFR|Yell and Fetlar
GB|GBYKE|Yoker
GB|GBYLL|Yelland
GB|GBYLW|Holywood
GB|GBYLY|Hartley
GB|GBYMO|Yarmouth, GB
GB|GBYNT|Whitney
GB|GBYOS|Lydd on Sea
GB|GBYRK|York
GB|GBYTH|Blyth, GB YTH
GB|GBYVZ|Stonehouse
GB|GBZOY|Westonzoyland
GD|GDGRE|Grenville
GD|GDHIL|Hillsborough, Carriacou Is
GD|GDSTG|Saint George's
GE|GEABK|Sukhumi
GE|GEANA|Anaklia
GE|GEBUS|Batumi
GE|GEIES|Khashmi
GE|GEKUL|Kulevi
GE|GEPTI|Poti
GE|GESPS|Sup'sa
GF|GFCAY|Cayenne
GF|GFCCY|Awala-Yalimapo
GF|GFDDC|Degrad des Cannes
GF|GFLCY|Ouanary
GF|GFOYP|Saint-Georges
GF|GFQKR|Kourou
GF|GFREM|Degrad des Cannes-Pariacabo Pt/Remire
GF|GFSLM|Saint-Laurent-du-Maroni
GG|GGACI|Alderney
GG|GGGCI|Guernsey
GG|GGSPT|Saint Peter Port, GG
GH|GHADA|Ada
GH|GHAUR|Aura
GH|GHAXI|Axim
GH|GHCCT|Cape Coast
GH|GHKIT|Keta
GH|GHSEK|Sekondi
GH|GHSHA|Shama
GH|GHSPD|Saltpond
GH|GHTEM|Tema
GH|GHTKD|Takoradi
GH|GHWEA|Winneba
GI|GIGIB|Gibraltar
GL|GLAGM|Tasiilaq
GL|GLDAN|Daneborg
GL|GLFHN|Kangerdluarssoruseg (Faringehavn
GL|GLGOH|Nuuk (Godthaab)
GL|GLIUT|Ivigtut
GL|GLJAV|Ilulissat (Jakobshavn)
GL|GLJCH|Qasigiannguit (Christianshaab)
GL|GLJEG|Aasiaat (Egedesminde)
GL|GLJFR|Paamiut (Fredrikshaab)
GL|GLJGO|Qeqertarsuaq (Godhavn)
GL|GLJGR|Kangilinguit (Gronnedal)
GL|GLJHS|Sisimiut (Holsteinsborg)
GL|GLJJU|Qaqortoq (Julianehaab)
GL|GLJNN|Nanortalik
GL|GLJSU|Maniitsoq (Sukkertoppen)
GL|GLKAN|Kangerlussuaq Havn
GL|GLKUL|Kullorsuaq
GL|GLKUN|Kuummiut
GL|GLKUS|Kulusuk
GL|GLMML|Maarmorliik
GL|GLMRG|Mesters Vig
GL|GLNAL|Nalunaq Gold Mine
GL|GLNAQ|Qaanaaq
GL|GLOBY|Illorqortoormiut (Scoresbysund)
GL|GLSEQ|Seqi Olivine Mine
GL|GLTHU|Pituffik
GL|GLTNT|Tiniteqilaaq
GL|GLTOV|Toqqusaq
GL|GLUAK|Narsarsuaq
GL|GLUMD|Uummannaq
GM|GMBJL|Banjul
GM|GMSUK|Sukuta
GN|GNBEL|Bel-Air
GN|GNBFA|Boffa
GN|GNBRP|Port de Boke
GN|GNBTY|Benty
GN|GNCKY|Conakry
GN|GNDKA|Dubreka
GN|GNDPL|Dapilon
GN|GNKMC|Kamsar
GN|GNKMR|Port-Kamsar
GN|GNKTG|Katougouma
GN|GNPMT|Dougoula
GN|GNSBY|Moresby
GP|GPAIF|Baillif
GP|GPBBR|Basse-Terre
GP|GPBMH|Baie-Mahault
GP|GPBOU|Bouillante
GP|GPCBE|Capesterre-Belle-Eau
GP|GPDHR|Deshaies
GP|GPFAE|Folle-Anse
GP|GPFPI|Anse-Bertrand
GP|GPGOS|Le Gosier
GP|GPGRB|Grand-Bourg
GP|GPMSB|Marigot, GP
GP|GPPBG|Petit-Bourg
GP|GPPTL|Port-Louis, GP
GP|GPPTP|Point-a-Pitre Apt
GP|GPSFC|Saint-Francois
GQ|GQBSG|Bata
GQ|GQBUL|Butuku-Luba
GQ|GQCOG|Cogo
GQ|GQLUB|Luba
GQ|GQPET|Punta Europa Terminal
GQ|GQSER|Serpentina Terminal
GQ|GQSSG|Malabo
GQ|GQZAF|Zafiro Terminal
GR|GRACL|Achladi
GR|GRADL|Adamas Milos
GR|GRAEF|Agia Efimia
GR|GRAEG|Aegina
GR|GRAEN|Aigion
GR|GRAGA|Agria
GR|GRAGE|Agios Georgios
GR|GRAGF|Agios Nikolaos Fokidas
GR|GRAGG|Agistri Aiginas
GR|GRAGK|Agiokampos Larissas
GR|GRAGM|Agia Marina Fthiotidas
GR|GRAGN|Agathonisi
GR|GRAGO|Agios Efstratios
GR|GRAGT|Agio Theodoroi
GR|GRAID|Aidipsou
GR|GRAIG|Aigiali Amorgou
GR|GRAIO|Alimos
GR|GRAKH|Akhillion
GR|GRAKI|Agios Kirykos
GR|GRAKM|Agia Kyriaki (Trikeri Magnisia)
GR|GRAKO|Agios Konstantinos
GR|GRAKT|Aktio Vonitsas
GR|GRALG|Plakias
GR|GRALO|Alonnisos
GR|GRAMF|Amfilochia
GR|GRAMI|Amoliani
GR|GRAML|Agia Marina Lerou
GR|GRAMR|Agia Marina Aiginas
GR|GRANA|Anafi
GR|GRAND|Andros
GR|GRANI|Agios Nikolaos, Kriti
GR|GRANL|Agnontas Skopelos
GR|GRANP|Antiparos
GR|GRANT|Andirrion
GR|GRAOK|Karpathos
GR|GRAON|Kounoupidiana
GR|GRAOR|Agiokampos Oreon
GR|GRAPE|Agia Pelagia
GR|GRAPL|Amaliapolis
GR|GRAPV|Asprovalta
GR|GRARD|Arkioi Dodekanissou
GR|GRARK|Arkitsa
GR|GRARM|Argostolion
GR|GRARS|Astros
GR|GRARX|Araxos
GR|GRASF|Agios Stefanos Corfu
GR|GRASS|Aspropirgos
GR|GRAST|Astakos
GR|GRATA|Atalandi
GR|GRATK|Antikyra
GR|GRATL|Atherinolakos Ierapetras
GR|GRATN|Athinios Thira Santorini
GR|GRATS|Altsi
GR|GRAVA|Avlida
GR|GRAXD|Alexandroupolis
GR|GRCFU|Kerkira (Corfu)
GR|GRCHQ|Chania
GR|GRCLK|Chalkida
GR|GRCSF|Khora Sfakion
GR|GRDAF|Dafni
GR|GRDIA|Diafanion
GR|GRDIK|Diakofti Kythiron
GR|GRDMB|Dombraina Boiotias
GR|GRDON|Donousa Kykladon
GR|GRDOS|Delos
GR|GRDPA|Drapetzona
GR|GRDRE|Drepano Riou
GR|GRDSD|Prosotsani
GR|GREDI|Edipsos
GR|GREEU|Eleusina
GR|GREGI|Eginion
GR|GRELN|Elafonissos Lakonias
GR|GRELT|Eleftheres
GR|GREPI|Epidavros
GR|GRERE|Eretria
GR|GRERK|Ereikousses Diapontioi Islands
GR|GRERM|Ermioni
GR|GRERY|Erythres
GR|GRETK|Eratini
GR|GREYD|Eydilos
GR|GRFAM|Farmakonissi Dodekanissos
GR|GRFIS|Fiskardo
GR|GRFLS|Eleusis
GR|GRFNR|Faneromeni Salaminas
GR|GRFOL|Folegandros
GR|GRFOU|Fournoi
GR|GRGAD|Gavdos Chanea
GR|GRGAL|Galatas Troizinas
GR|GRGAV|Gavrion
GR|GRGFD|Glyfada
GR|GRGLO|Glossa
GR|GRGLX|Galaxidi
GR|GRGLY|Glyfa Fthiotidas
GR|GRGMA|Agia Marina Grammatikou Attikis
GR|GRGOV|Gouvion
GR|GRGPA|Patras
GR|GRGYT|Gythion
GR|GRHAL|Halki Dodekanison
GR|GRHER|Heraklion (Iraklion)
GR|GRHER|Iraklion (Heraklion)
GR|GRHRK|Herakleia Kykladon
GR|GRHYD|Hydra (Idhra)
GR|GRHYD|Idhra (Hydra)
GR|GRIER|Ierapetra
GR|GRIES|Ierissos
GR|GRIGO|Igoumenitsa
GR|GRINO|Inousses
GR|GRIOS|Ios
GR|GRITA|Itea
GR|GRITH|Ithaki (Ithaca)
GR|GRITM|Isthmia
GR|GRJKH|Chios
GR|GRJMK|Mykonos
GR|GRJNX|Naxos
GR|GRJSH|Siteia
GR|GRJSI|Skiathos
GR|GRJSY|Syra (Syros)
GR|GRJSY|Syros (Syra)
GR|GRJTR|Thira
GR|GRJTY|Astypalaia
GR|GRKAG|Karkinagri Ikarias
GR|GRKAH|Kato Achaia
GR|GRKAI|Kalamos Island (Lefkada)
GR|GRKAK|Katakolon
GR|GRKAP|Kapsalion (Kythira)
GR|GRKAR|Neon Karlovasion
GR|GRKAS|Kastellorizou (ex Megisti)
GR|GRKDM|Kardamyla
GR|GRKEA|Kea (Tzia)
GR|GRKEF|Kefalos Ko
GR|GRKEI|Katerini
GR|GRKEM|Kosta Ermionidas
GR|GRKER|Keramoti
GR|GRKGS|Kos
GR|GRKIM|Kimi (Kymi)
GR|GRKIM|Kymi (Kimi)
GR|GRKIN|Koilas Ermionidos
GR|GRKIO|Kiato
GR|GRKIP|Kiparissia
GR|GRKIS|Kastelli Kissamou
GR|GRKLD|Kalathos Rodou
GR|GRKLI|Klima
GR|GRKLL|Kalilimenes
GR|GRKLM|Kalamaki
GR|GRKLX|Kalamata
GR|GRKMI|Kalymnos
GR|GRKMS|Kimolos
GR|GRKNS|Kontias Limnou
GR|GRKOF|Koufonissia Kykladon
GR|GRKPS|Kopanos
GR|GRKRE|Kamares Sifnos
GR|GRKRM|Kardamaina Kos
GR|GRKRT|Korinthos
GR|GRKSA|Kassiopis
GR|GRKSI|Kastos Island
GR|GRKSJ|Kassos
GR|GRKSK|Kamiros Skala
GR|GRKSP|Kassiopi Corfu
GR|GRKST|Karystos
GR|GRKTP|Katapola
GR|GRKTS|Keratsinion
GR|GRKVA|Kavala
GR|GRKYL|Kyllini
GR|GRKYM|Kimasi
GR|GRKYT|Kythnos
GR|GRLAR|Lardos Rhodes
GR|GRLAV|Laurium (Lavrion)
GR|GRLAV|Lavrion (Laurium)
GR|GRLDR|Lindos Rodou
GR|GRLEF|Lefkandi
GR|GRLEV|Lefkada (Lefkas)
GR|GRLEV|Lefkas (Lefkada)
GR|GRLFK|Lefkimmi
GR|GRLIA|Linaria
GR|GRLII|Limni
GR|GRLIN|Linoperamata Hrakliou
GR|GRLIP|Lipsoi
GR|GRLIX|Lixuri
GR|GRLND|Leonidion
GR|GRLRS|Leros
GR|GRLRY|Larymna
GR|GRLTR|Loutro Chanion
GR|GRLVR|Aliverio
GR|GRM8L|Magoula, GR
GR|GRMDR|Moudhros
GR|GRMEA|Methana
GR|GRMEG|Megalon Livadion
GR|GRMEL|Mesolongion
GR|GRMEN|Menidi
GR|GRMET|Methoni
GR|GRMGL|Magoula, GR MGL
GR|GRMGN|Meganisi
GR|GRMHI|Mesta Hiou
GR|GRMJT|Mytilene
GR|GRMKP|Marathokampos Samou
GR|GRMOL|Molyvos
GR|GRMON|Monemvasia
GR|GRMOU|Moutsouna
GR|GRMPO|Mpoukaris
GR|GRMRM|Marmari
GR|GRMRS|Myrties Kalymnou
GR|GRMSA|Malessina
GR|GRMSS|Messongis
GR|GRMTR|Mathraki Diapontioi Island
GR|GRMVO|Moni Vatopediou
GR|GRMXK|Mastichari Kos
GR|GRMYB|Myrtos Beach
GR|GRMYL|Mylaki
GR|GRMYR|Mirina
GR|GRNAF|Nafplion
GR|GRNAR|Nea Artaki
GR|GRNAS|Naoussa Parou
GR|GRNEA|Neapolis
GR|GRNID|Nidhrion
GR|GRNIS|Nisiros
GR|GRNKA|Nea Kallikratia
GR|GRNKV|Nea Karvali
GR|GRNMA|Nea Moudhania
GR|GRNPK|Navpaktos
GR|GRNPY|Nea Playia
GR|GRNST|Nea Stira
GR|GROIK|Oia Kyklades
GR|GRORE|Orei
GR|GRORO|Oropos
GR|GROTH|Othonoi
GR|GROTO|Agios Stefanos Avliotes
GR|GROUR|Ouranopolis
GR|GRP5T|Platy
GR|GRPAA|Psara
GR|GRPAO|Paloukia
GR|GRPAR|Parga
GR|GRPAS|Paros
GR|GRPAX|Paxi
GR|GRPCH|Paleochora
GR|GRPEB|Petani Beach
GR|GRPEL|Pelasyia
GR|GRPEP|Palaia Epidavros
GR|GRPER|Perama
GR|GRPFA|Palaia Fokaia
GR|GRPGM|Perama Geras Mytilinis
GR|GRPHE|Porto Heli
GR|GRPIA|Platania
GR|GRPIL|Agia Galini
GR|GRPIR|Piraeus
GR|GRPIS|Pissaetos Ithakis
GR|GRPIT|Pitra
GR|GRPKE|Poros Kefallinias
GR|GRPKI|Prassa Kimolos
GR|GRPKK|Lakkion
GR|GRPLC|Polychnitos Lesvou
GR|GRPLG|Platygiali Etoloakarnanias
GR|GRPLI|Pyli
GR|GRPLM|Plomarion
GR|GRPLV|Petra, GR
GR|GRPME|Pachi
GR|GRPMS|Patmos
GR|GRPNT|Ormos Panormou
GR|GRPOA|Potamos Antikithera
GR|GRPPI|Prinos Thassou
GR|GRPRE|Petries Evvoias
GR|GRPRN|Prasonisi Rhodes
GR|GRPRO|Proti
GR|GRPRR|Perea
GR|GRPSA|Psakhna
GR|GRPSE|Phserimos Dodekanisou
GR|GRPSF|Paleohora Sfakion
GR|GRPSK|Pessada Kefallinnias
GR|GRPTC|Petriti
GR|GRPTE|Pteleos
GR|GRPTI|Plataria
GR|GRPTK|Politika
GR|GRPTL|Lagos (Porto-Lago)
GR|GRPTR|Poros Trizinias
GR|GRPVK|Preveza/Lefkas
GR|GRPXO|Antipaxoi
GR|GRPYL|Pylos
GR|GRPYR|Pyrgos
GR|GRPYT|Pythagoreion
GR|GRPYV|Peyki Evvoias
GR|GRRAF|Rafina
GR|GRRET|Rethymnon
GR|GRREV|Revithoussa
GR|GRRHO|Rhodes, GR
GR|GRRIO|Rio, GR
GR|GRRIZ|Rizes
GR|GRROU|Agia Roumeli
GR|GRSAI|Sami
GR|GRSAL|Salamis
GR|GRSAM|Samothraki
GR|GRSAT|Frikes Ithakis
GR|GRSCR|Stavrochorion
GR|GRSDH|Souda
GR|GRSER|Seriphos
GR|GRSFN|Souflion
GR|GRSGB|Saint George, GR
GR|GRSGI|Sigrion
GR|GRSGR|Sigri Lesvou
GR|GRSGT|Sagiada Thesprotias
GR|GRSHA|Stavros Halkidikis
GR|GRSHC|Schinousa Kykladon
GR|GRSHI|Shinari Zakynthou
GR|GRSII|Sikinos
GR|GRSIK|Sikionia
GR|GRSKA|Skaramangas
GR|GRSKD|Skafidia
GR|GRSKG|Thessaloniki
GR|GRSKM|Skaloma
GR|GRSKO|Skopelos
GR|GRSKU|Skiros
GR|GRSLA|Souvala
GR|GRSMI|Samos
GR|GRSNK|Salonika
GR|GRSOG|Sougia Chanion
GR|GRSOI|Soroni
GR|GRSOR|Soupri
GR|GRSOS|Assos
GR|GRSOU|Soussaki
GR|GRSPE|Spetsai
GR|GRSTI|Stratoni
GR|GRSTN|Saint Nicolas
GR|GRSUD|Suda Bay
GR|GRSYM|Symi
GR|GRSYS|Stylis (Stylida)
GR|GRSYS|Stylida (Stylis)
GR|GRSYV|Syvota
GR|GRTEM|Artemis
GR|GRTHM|Thymaina Island
GR|GRTHP|Thisvi Port
GR|GRTIL|Tilos
GR|GRTIN|Tinos
GR|GRTKO|Thessi Kyrillo
GR|GRTLA|Tolo Argolidos
GR|GRTRK|Trikeri
GR|GRTRS|Thirasia
GR|GRTRY|Trypiti Chalkidikis
GR|GRTSA|Benitsa
GR|GRTSI|Tsingeli
GR|GRTSO|Thasos
GR|GRTVR|Tavros
GR|GRVAB|Vatika Bay
GR|GRVLC|Volissos (Limnia) Chios
GR|GRVLM|Vouliagmeni
GR|GRVOL|Volos
GR|GRVOM|Voudia Milos
GR|GRVRI|Vrisakia
GR|GRVSS|Vassiliki Leykadas
GR|GRVTH|Port Vathy (Vathy)
GR|GRVTH|Vathy (Port Vathy)
GR|GRXIR|Xirokampos Leros
GR|GRXKB|Xirokambion
GR|GRXYT|Xylokeratia Milos
GR|GRXZX|Elaiokhoria
GR|GRYAL|Yaltra
GR|GRYER|Yerakini
GR|GRYLI|Yali Island
GR|GRYPS|Ypsos
GR|GRZAQ|Serifos
GR|GRZTH|Zakynthos
GS|GSGRV|Grytviken
GS|GSLEH|Leith Harbour
GT|GTCHR|Champerico
GT|GTE8C|El Carmen
GT|GTELE|El Estor
GT|GTLAA|La Aurora
GT|GTLIV|Livingston
GT|GTPBR|Puerto Barrios
GT|GTPRQ|Puerto Quetzal
GT|GTRIO|Rio Bravo
GT|GTSNJ|San Jose, GT
GT|GTSTC|Puerto Santo Tomas de Castilla
GT|GTTUC|Tecun Uman
GT|GTVIN|Villa Nueva
GU|GUAPR|Apra (Agana)
GU|GUBRR|Barrigada
GU|GUGUM|Guam
GW|GWBNT|Binta
GW|GWBOL|Bolama
GW|GWBQE|Bubaque
GW|GWCAC|Cacheu
GW|GWCJA|Canjaja
GW|GWFAR|Farim
GW|GWOXB|Bissau
GY|GYANT|Adventure
GY|GYEVR|Everton
GY|GYGEO|Georgetown, GY
GY|GYGFO|Bartica
GY|GYLDN|Linden
GY|GYNAM|New Amsterdam
HK|HK9YM|Yau Ma Tei
HK|HKABD|Aberdeen, HK
HK|HKALC|Ap Lei Chau
HK|HKCWB|Causeway Bay
HK|HKHKC|Ha Kwai Chung
HK|HKHKG|Hong Kong
HK|HKKWN|Kowloon
HK|HKLAM|Lamma Island
HK|HKTOL|Tolo Harbour
HK|HKTST|Tsim Sha Tsui
HK|HKVIC|Victoria, HK
HK|HKWNI|Wan Chai
HK|HKYUE|Yuen Long
HM|HMHEA|Heard Island
HM|HMMCD|McDonald Island
HN|HNAMP|Amapala
HN|HNGJA|Guanaja
HN|HNHNN|Henecan
HN|HNLCE|La Ceiba
HN|HNOMO|Omoa
HN|HNPCA|Puerto Castilla
HN|HNPCR|Puerto Cortes
HN|HNRTB|Roatan
HN|HNRTM|Mahogany Bay
HN|HNSAP|San Pedro Sula
HN|HNSLO|San Lorenzo, HN
HN|HNTEA|Tela
HN|HNTGU|Tegucigalpa
HN|HNTJI|Trujillo, HN
HR|HR9SA|Velika Mlaka
HR|HRALJ|Aljmas
HR|HRATL|Antenal
HR|HRBAK|Bakar
HR|HRBAS|Baska
HR|HRBAT|Batina
HR|HRBLC|Belisce
HR|HRBLE|Blace
HR|HRBNM|Biograd na Moru
HR|HRBOL|Bol
HR|HRBOR|Borovo
HR|HRBRB|Brbinj/Lucina
HR|HRBRI|Brioni
HR|HRBRV|Borovo Selo
HR|HRBZA|Bozava
HR|HRCRA|Crikvenica
HR|HRCRS|Cres
HR|HRCVT|Cavtat
HR|HRDAL|Dalmacia
HR|HRDBV|Dubrovnik
HR|HRDLJ|Dalj
HR|HRDNC|Donje Celo
HR|HRDRK|Drvenik
HR|HRDUR|Dugi Rat
HR|HRERD|Erdut
HR|HRFIL|Filipjakov
HR|HRFNA|Fazana
HR|HRGNA|Gazenica
HR|HRHVA|Hvar
HR|HRILO|Ilok
HR|HRIST|Ist
HR|HRJAB|Jablanac
HR|HRJDR|Jadrija
HR|HRJSA|Jelsa, HR
HR|HRKAB|Karlobag
HR|HRKAL|Kali
HR|HRKFR|Kanfanar
HR|HRKJV|Kijevo
HR|HRKLK|Klek
HR|HRKMN|Klimno
HR|HRKMZ|Komiza
HR|HRKOR|Korcula
HR|HRKOS|Kostrena
HR|HRKPR|Kaprije
HR|HRKRA|Kraljevica
HR|HRKRK|Krk
HR|HRKRM|Koromacno
HR|HRKUK|Kukljica
HR|HRKZA|Kneza
HR|HRLAM|Lamjane
HR|HRLKR|Lokrum
HR|HRLPD|Lopud
HR|HRLPR|Lopar
HR|HRLST|Lastovo
HR|HRLSZ|Mali Losinj
HR|HRMAK|Makarska
HR|HRMAL|Malinska
HR|HRMAS|Maslenica
HR|HRMET|Metkovic
HR|HRMHV|Mohovo
HR|HRMIL|Milna
HR|HRMIZ|Mali Iz
HR|HRMNK|Misnjak
HR|HRMOD|Moscenicka Draga
HR|HRMOM|Momjan
HR|HRMRG|Merag
HR|HRMRJ|Muna na Zirju
HR|HRMTA|Martinscica
HR|HRMUR|Murter
HR|HRN9F|Fericanci
HR|HRNDD|Novigrad (Dalmacija)
HR|HRNOV|Novaglia
HR|HRNRZ|Nerezine
HR|HRNVD|Novi Vinodolski
HR|HRNVG|Novigrad
HR|HRNVL|Novalja
HR|HROMI|Omisalj
HR|HROMS|Omis
HR|HRONJ|Obonjan
HR|HROPA|Opatija
HR|HROPT|Opatovac
HR|HRORB|Orebic
HR|HROSI|Osijek
HR|HRPAG|Pag
HR|HRPAS|Pasman
HR|HRPCA|Pucisca
HR|HRPLA|Polace
HR|HRPLE|Ploce
HR|HRPLM|Plomin
HR|HRPMN|Pomena
HR|HRPNT|Punat
HR|HRPOR|Porec
HR|HRPRE|Preko
HR|HRPRI|Primosten
HR|HRPRN|Prizna
HR|HRPRP|Prapratno
HR|HRPRS|Prvic Sepurine
HR|HRPRV|Prvic
HR|HRPRZ|Porozina
HR|HRPUY|Pula
HR|HRPVK|Privlaka
HR|HRRAB|Rab
HR|HRRAS|Rasa
HR|HRRBC|Rabac
HR|HRRES|Duga Resa
HR|HRRGC|Rogac
HR|HRRGN|Rogoznica
HR|HRRJK|Rijeka
HR|HRROV|Rovinj
HR|HRRVC|Rugvica
HR|HRSAL|Sali
HR|HRSBD|Slavonski Brod
HR|HRSBR|Sobra
HR|HRSDR|Sudurad
HR|HRSEN|Senj
HR|HRSGD|Stari Grad
HR|HRSGR|Starigrad
HR|HRSIB|Sibenik
HR|HRSIL|Silba
HR|HRSIS|Sisak
HR|HRSLA|Slano
HR|HRSLC|Selce
HR|HRSLO|Silo
HR|HRSLT|Slatine
HR|HRSMN|Sumartin
HR|HRSPL|Splitska
HR|HRSPU|Split
HR|HRSRD|Skradin
HR|HRSRG|Sarengrad
HR|HRSSK|Susak, HR
HR|HRSTM|Stomorska
HR|HRSTO|Ston
HR|HRSTP|Sustjepan
HR|HRSUC|Sucuraj
HR|HRSUP|Supetar
HR|HRSUR|Sucurac
HR|HRSUS|Susak, HR SUS
HR|HRSUT|Sutivan
HR|HRSVJ|Sveti Juraj
HR|HRSVK|Sveti Kajo
HR|HRTKN|Tkon
HR|HRTNO|Tisno
HR|HRTNR|Tunarica
HR|HRTRI|Tribunj
HR|HRTRJ|Trpanj
HR|HRTRK|Trstenik
HR|HRTRO|Trogir
HR|HRTUR|Turanj
HR|HRUBL|Ubli
HR|HRUMG|Umag
HR|HRUNJ|Unije
HR|HRUVM|Uvala Mir
HR|HRVDC|Vodice
HR|HRVGN|Viganj
HR|HRVIS|Vis
HR|HRVIZ|Veli Iz
HR|HRVLB|Valbiska
HR|HRVLK|Vela Luka
HR|HRVLN|Veli Losinj
HR|HRVRA|Vranjic
HR|HRVRG|Vrgada
HR|HRVRK|Vrbnik
HR|HRVRR|Vrsar
HR|HRVRS|Vrboska
HR|HRVUK|Vukovar
HR|HRXXX|RIS Inland waterways, HR
HR|HRZAD|Zadar
HR|HRZGL|Zigljen
HR|HRZLR|Zlarin
HR|HRZUT|Zut Marina
HT|HTACA|Les Cayes
HT|HTCAP|Cap-Haitien
HT|HTCRC|Caracol
HT|HTFLI|Fort Liberte
HT|HTFOM|Fond Mombin
HT|HTGVS|Gonaives
HT|HTJAK|Jacmel
HT|HTJEE|Jeremie
HT|HTLFF|Lafiteau
HT|HTMIR|Miragoane
HT|HTPAP|Port-au-Prince
HT|HTPEG|Petit Goave
HT|HTPLH|Lafito Port
HT|HTSMC|Baie de Saint-Marc
HU|HUADY|Adony
HU|HUAFU|Almasfuzito
HU|HUAKT|Andornaktalya
HU|HUALS|Alsoors
HU|HUASZ|Alsozsolca
HU|HUBDA|Berhida
HU|HUBFU|Balatonfured
HU|HUBRS|Badacsonyors
HU|HUBUD|Budapest
HU|HUBZE|Berzence
HU|HUBZO|Balatonszarszo
HU|HUCMR|Csomor
HU|HUCPE|Csepel
HU|HUDEB|Debrecen
HU|HUDPA|Dunapataj
HU|HUDRE|Dunaremete
HU|HUDUU|Dunaujvaros
HU|HUDVE|Dunavecse
HU|HUEBS|Ebes
HU|HUERC|Ercsi
HU|HUERD|Erdobenye
HU|HUEST|Esztergom
HU|HUFVS|Ferencvaros
HU|HUGNY|Gonyu
HU|HUGYO|Gyor
HU|HUHAL|Halasztelek
HU|HUHRT|Harta
HU|HUHYF|Hegyfalu
HU|HUJKZ|Jaszarokszallas
HU|HUKAR|Karcag
HU|HUKCO|Kalocsa
HU|HUKET|Ketegyhaza
HU|HUKIA|Kisvarda
HU|HUKKU|Kekkut
HU|HUKOM|Komarom
HU|HUKOR|Kormend
HU|HULAB|Labatlan
HU|HULMY|Lagymanyos
HU|HUMCQ|Miskolc
HU|HUMKN|Mecseknadasd
HU|HUMOH|Mohacs
HU|HUMTY|Martely
HU|HUNGB|Nagybajom
HU|HUNSZ|Neszmely
HU|HUNZA|Nagyrada
HU|HUOOD|God
HU|HUPAL|Palmonostora
HU|HUPES|Szigetcsep
HU|HURSP|Sarospatak
HU|HUSZD|Szentendre
HU|HUSZE|Szeged
HU|HUSZM|Szigetszentmiklos
HU|HUTAC|Tac
HU|HUTHT|Tahitotfalu
HU|HUTOJ|Tokaj
HU|HUUPS|Ujpest
HU|HUVIG|Visegrad
HU|HUXEL|Kecel
HU|HUXXX|RIS Inland waterways, HU
HU|HUZAR|Aszar
HU|HUZSI|Zsira
HU|HUZTK|Zlate Klasy
ID|IDADB|Adang Bay
ID|IDAGR|Anggrek
ID|IDAJN|Arjuna, Java
ID|IDAKE|Akeselaka
ID|IDAMA|Amamapare, Ij
ID|IDAMP|Ampenan, Bali
ID|IDAMQ|Ambon, Molucas
ID|IDANG|Angar
ID|IDANO|Anoa Natuna Pt.
ID|IDANR|Anyer Kidul
ID|IDAPN|Ampana
ID|IDARB|Aroe Bay
ID|IDASI|Asike
ID|IDAUN|Arun
ID|IDBAK|Batu Kilat
ID|IDBAL|Balongan Terminal
ID|IDBAM|Batuampar
ID|IDBAP|Batu Ampar, ID
ID|IDBDJ|Banjarmasin
ID|IDBEK|Bekapai Terminal
ID|IDBEN|Benete
ID|IDBET|Belida Terminal
ID|IDBGD|Bagendang
ID|IDBGG|Banggai
ID|IDBHI|Bakuheni
ID|IDBIK|Biak, Irian Jaya
ID|IDBIR|Biringkassi
ID|IDBIT|Bitung, Sulawesi
ID|IDBJU|Banjuwangi, Java
ID|IDBKS|Bengkulu, Sumatra
ID|IDBLG|Belang-Belang
ID|IDBLH|Balohan
ID|IDBLI|Blinju, Banka
ID|IDBLL|Blang Lancang, St
ID|IDBLT|Belitung
ID|IDBLV|Beliling
ID|IDBLW|Belawan, Sumatra
ID|IDBMT|Bima Terminal, Jv
ID|IDBMU|Bima, Sb
ID|IDBNG|Bonggala
ID|IDBNI|Banyuwangi
ID|IDBNT|Belanak Terminal
ID|IDBOA|Benoa
ID|IDBPN|Balikpapan
ID|IDBRT|Teluk Kabung
ID|IDBTM|Batam Island
ID|IDBTN|Banten
ID|IDBTW|Batulicin
ID|IDBUA|Bula
ID|IDBUG|Buleleng, Bali
ID|IDBUR|Batu Ampar, ID BUR
ID|IDBUW|Baubau
ID|IDBXT|Bontang, Kl
ID|IDBYQ|Bunyu
ID|IDCBN|Cirebon (Tjeribon)
ID|IDCEB|Celukan Bawang, Bl
ID|IDCER|Cereweh
ID|IDCIW|Ciwandan
ID|IDCSA|Cape Sago
ID|IDCTO|New Priok Port
ID|IDCXP|Cilacap (Tjilatjap)
ID|IDDAS|Dabo, Singkep Isl
ID|IDDIV|Diviematra
ID|IDDJA|Djankar
ID|IDDJB|Jambi, Sumatra
ID|IDDJJ|Jayapura, Irian Jaya
ID|IDDMA|Demta
ID|IDDOB|Dobo
ID|IDDOG|Donggi
ID|IDDUM|Dumai, Sumatra
ID|IDELA|Elat
ID|IDENO|Kuala Enok
ID|IDEXS|Exspan
ID|IDFKQ|Fak Fak, Irian Jaya
ID|IDFTG|Pelabuhan Futong Terminal
ID|IDGEE|Gee Island
ID|IDGIL|Gilimanuk, Bali
ID|IDGKG|Garong Kong
ID|IDGNS|Gunung Sitoli, St
ID|IDGRE|Gresik, Java
ID|IDGTO|Gorontalo, Sulawesi
ID|IDGTS|Gatot Subroto Permai
ID|IDIBT|Indonesia Bulk Terminal
ID|IDINA|Inanwatan
ID|IDJBK|Jababeka
ID|IDJBT|Jabung Terminal
ID|IDJEP|Jepara
ID|IDJIP|Jogja Inland Port
ID|IDJKT|Jakarta, Java
ID|IDJOR|Jorong Anchorage
ID|IDJPU|Jakarta Pusat
ID|IDJWA|Jawa Timur
ID|IDKAH|Kahayan Bay
ID|IDKAM|Kambunong, Celebes
ID|IDKAR|Karosa, Sulawesi
ID|IDKAS|Kasim, Ij
ID|IDKAU|Kau
ID|IDKBH|Kalabahi
ID|IDKDI|Kendari, Sulawesi
ID|IDKDW|Kendawangan
ID|IDKEM|Kempo, Sb
ID|IDKGH|Krueng Geukueh
ID|IDKHY|Kahyangan
ID|IDKID|Kidjang, Bintan
ID|IDKKA|Kuala Kapuas, Kl
ID|IDKKB|Kunak, Borneo
ID|IDKMD|Komodo
ID|IDKNL|Kolonodale
ID|IDKNT|Kakap Natuna Terminal
ID|IDKOE|Kupang, Timor
ID|IDKOJ|Koja
ID|IDKOK|Kokas
ID|IDKOL|Kolaka
ID|IDKPL|Kampung Laut
ID|IDKPN|Kotapinang, Baru
ID|IDKRG|Kariangau
ID|IDKRY|Krueng Raya
ID|IDKSE|Kassue
ID|IDKSO|Kalbut Situbondo
ID|IDKTG|Ketapang, Kl
ID|IDKTJ|Kuala Tanjung
ID|IDKUA|Kualalangsa
ID|IDKUM|Kumai
ID|IDLAH|Labuha, Molucas
ID|IDLAS|Langsa, Sumatra
ID|IDLAT|Lalang Terminal, St
ID|IDLBM|Lobam
ID|IDLBO|Labuan Bajo
ID|IDLBR|Lembar
ID|IDLIF|Lifamatola
ID|IDLKI|Loki
ID|IDLLA|Lawe-Lawe, Kl
ID|IDLOM|Lombok
ID|IDLSW|Lhokseumawe
ID|IDLTT|Lubuk Tutung
ID|IDLUW|Luwuk
ID|IDMAI|Mapia Island
ID|IDMAJ|Majene, Sv
ID|IDMAK|Makassar
ID|IDMAL|Mangole
ID|IDMAR|Marabahan
ID|IDMBK|Muara Bangkong
ID|IDMDC|Manado
ID|IDMDR|Madura Terminal
ID|IDMEQ|Meulaboh, Sumatra
ID|IDMES|Medan, Sumatra
ID|IDMGB|Manggis
ID|IDMIT|Misool Terminal
ID|IDMJU|Mamuju
ID|IDMKJ|Mangkajang
ID|IDMKQ|Merauke, Irian Jaya
ID|IDMKW|Manokwari, Irian Jaya
ID|IDMLI|Malili, Sulawesi
ID|IDMNT|Mantang, Riau
ID|IDMOF|Maumere, Flores
ID|IDMOR|Mornopo
ID|IDMOW|Morowali
ID|IDMPN|Muara Pantai
ID|IDMPU|Mekar Putih
ID|IDMRB|Merantibunting, Sumatra
ID|IDMRI|Musi River, Sumatra
ID|IDMRK|Merak, Java
ID|IDMSB|Muara Siberut
ID|IDMSK|Muara Sabak
ID|IDMTU|Muturi
ID|IDMUB|Muara Berau
ID|IDMUD|Muara Djawa
ID|IDMUO|Muntok, Banka
ID|IDMUP|Muara Pegah
ID|IDMUW|Muara Teweh
ID|IDNIP|Nipah
ID|IDNNX|Nunukan
ID|IDNPL|North Pulau Laut
ID|IDOBI|Obi Island
ID|IDOJA|Olah Jasa Andal/Jakarta
ID|IDOLO|Olee Lheue
ID|IDOST|PT Oki Pulp And Papper Terminal
ID|IDPAC|Paciran
ID|IDPAG|Pagatan, Kalimantan
ID|IDPAL|Palu
ID|IDPAM|Pamenang
ID|IDPAS|Pasir Panjang, ID
ID|IDPAZ|Pasuruan, Java
ID|IDPBB|Pelabuhan Badas
ID|IDPBJ|Pulau Bunyu
ID|IDPDG|Padang
ID|IDPDJ|Tandjang
ID|IDPER|Perawang, ID
ID|IDPEX|Pekalongan, Java
ID|IDPGA|Pagerungan
ID|IDPGK|Pangkalpinang, Banka
ID|IDPGM|Pagimana
ID|IDPGX|Pangkal Balam, Banka
ID|IDPIR|Piru
ID|IDPJM|Pandjung Mani
ID|IDPKN|Pangkalanbuun
ID|IDPKR|Pangkalan Brandan, Sumatra
ID|IDPKS|Pangkalan Susu, Sumatra
ID|IDPKU|Pekanbaru
ID|IDPLA|Plaju, Sumatra
ID|IDPLM|Palembang, Sumatra
ID|IDPMB|Patimban Port
ID|IDPMG|Port Meneng
ID|IDPMK|Pomako
ID|IDPNG|Penuba
ID|IDPNJ|Panjang
ID|IDPNK|Pontianak, Kalimantan
ID|IDPNN|Pamanukan, Java
ID|IDPNT|Prointal, Jv
ID|IDPOT|Poto Tano
ID|IDPPO|Palapo, Sulawesi
ID|IDPPS|Pulangpisau
ID|IDPRN|Panarukan, Java
ID|IDPRO|Probolinggo, Java
ID|IDPSJ|Poso, Sulawesi
ID|IDPSS|Pulau Sambu, Riau
ID|IDPTK|Padang Tikar
ID|IDPTL|Pantoloan, Sv
ID|IDPUM|Pomalaa, Sulawesi
ID|IDPUT|Pulau Laut
ID|IDPWG|Perawang, ID PWG
ID|IDREO|Reo
ID|IDRGT|Rengat, Sumatra
ID|IDRNI|Ranai
ID|IDSAD|Sadau, Borneo
ID|IDSAE|Sangir
ID|IDSAG|Sangkapura
ID|IDSAH|Tanjung Sauh
ID|IDSAN|Sanang, Celebes
ID|IDSAP|Sape
ID|IDSAS|Sasayap
ID|IDSAT|Santan Terminal, Kl
ID|IDSBG|Sabang, Sumatra
ID|IDSBM|Subaim
ID|IDSBS|Sambas, Kalimantan
ID|IDSDA|Durian
ID|IDSDJ|Sidoarjo
ID|IDSEB|Sebangan Bay, Kalimantan
ID|IDSEP|Sepanjang Terminal
ID|IDSEQ|Sungai Pakning, Sumatra
ID|IDSGG|Senggigi
ID|IDSGO|Port Segoro Fajar Satryo/Jakarta
ID|IDSGQ|Sanggata
ID|IDSGU|Sanggau
ID|IDSIA|Siak Yechil, Riau
ID|IDSID|Sidangoli
ID|IDSKI|Sangkulirang, Kalimantan
ID|IDSKK|Soengei Kolak
ID|IDSKP|Sekupang
ID|IDSKW|Singkawang, Kalimantan
ID|IDSLG|Sibolga, Sumatra
ID|IDSMB|Semangka Bay, St
ID|IDSMQ|Sampit, Kalimantan
ID|IDSNG|Sinabang
ID|IDSOQ|Sorong
ID|IDSPA|Selat Pandjang, Sumatra
ID|IDSPH|Senipah Terminal
ID|IDSRG|Semarang
ID|IDSRI|Samarinda, Kalimantan
ID|IDSSO|Susu
ID|IDSTA|Selat Lampa
ID|IDSTN|Setagin
ID|IDSTU|Satui
ID|IDSUA|Suaran
ID|IDSUB|Surabaya
ID|IDSUG|Sungai Gerong, Sumatra
ID|IDSUK|Sukabumi
ID|IDSUM|Sumenep
ID|IDSUN|Sunut
ID|IDSUP|Sumenep, Madura
ID|IDSUQ|Sungai Guntung, Sumatra
ID|IDSUS|Susoh, Sumatra
ID|IDSWQ|Sumbawa
ID|IDSWT|Salawati Terminal
ID|IDSZA|Cikande
ID|IDSZH|Senipah
ID|IDTAB|Taboneo
ID|IDTAL|Tanah Laut
ID|IDTAN|Tanjunguban
ID|IDTAR|Tarjun
ID|IDTAX|Taliabu Island Apt, Moluccas
ID|IDTBG|Teluk Betung, Sumatra
ID|IDTBL|Toboali
ID|IDTBN|Tuban, Jv
ID|IDTBO|Tobelo
ID|IDTBR|Telukbayur
ID|IDTBT|Tandjung Batu, Riau
ID|IDTBU|Tanjung Buli
ID|IDTEG|Tegal, Java
ID|IDTER|Terempa
ID|IDTJB|Tanjungbalai
ID|IDTJQ|Tanjung Pandan
ID|IDTKA|Telok Ayer, Kalimantan
ID|IDTLI|Tolitoli
ID|IDTME|Tanjung Merangas
ID|IDTMK|Timika
ID|IDTMO|Telok Melano
ID|IDTNJ|Tanjungpinang
ID|IDTPN|Tanjung Pemancingan
ID|IDTRH|Tarahan
ID|IDTRK|Tarakan, Kalimantan
ID|IDTSE|Tanjung Sekong, Jv
ID|IDTTE|Ternate, Halmahera
ID|IDTUA|Tual
ID|IDTZD|Amurang
ID|IDUDG|Udang Natuna Terminal
ID|IDUPG|Ujung Pandang, Sulawesi
ID|IDUTC|Jakarta UTC1
ID|IDUTE|Jakarta UTC3
ID|IDWAI|Wainibe
ID|IDWAN|Wanam
ID|IDWED|Weda
ID|IDWGP|Waingapu, Sumba
ID|IDWSS|Wamsasi
IE|IEALQ|Alexandra Quay
IE|IEARD|Ardmore
IE|IEARH|Arklow Head (Ie009)
IE|IEARK|Arklow
IE|IEARO|Alexandra Road Oil
IE|IEATN|Annacotty
IE|IEAUG|Aughinish Island
IE|IEBBG|Balbriggan, IE
IE|IEBGY|Ballynacargy
IE|IEBHT|Blanchardstown
IE|IEBIF|B & I Ferryport
IE|IEBIT|B & I Terminal
IE|IEBLL|Ballina, IE
IE|IEBNA|Ballina, IE BNA
IE|IEBNG|Bangor, IE
IE|IEBTH|Bantry Harbour
IE|IEBTM|Baltimore, IE
IE|IEBUC|Buncrana
IE|IEBUR|Burtonport
IE|IEBVD|Ballydavid
IE|IEBYT|Bantry, IE
IE|IECAR|Carlingford, IE
IE|IECCT|Coastal Control Terminal
IE|IECFI|Castlefinn
IE|IECFN|Donegal
IE|IECHE|Cahirciveen
IE|IECLC|Clarecastle
IE|IECLD|Clare Island
IE|IECLG|Clogherhead
IE|IECLI|Clifden
IE|IECOB|Cobh
IE|IECRO|Crookhaven
IE|IECRS|Carrick-on-Suir
IE|IECTB|Castletown Bearhaven
IE|IEDCN|Duncannon/Saint Helens
IE|IEDDK|Dundalk
IE|IEDFA|Dublin-Ferryport Terminal 1
IE|IEDFB|Dublin-Ferryport Terminal 2
IE|IEDFC|Dublin-Ferryport Terminal 3
IE|IEDFT|Dublin-Dublin Ferryport Terminals
IE|IEDFY|Dunfanaghy
IE|IEDGV|Dungarvan
IE|IEDIN|Dingle, IE
IE|IEDLG|Dun Laoghaire
IE|IEDMF|Drogheda Maxol Facility
IE|IEDNM|Dunmore East
IE|IEDPP|Drogheda Premiere Periclase
IE|IEDRO|Drogheda
IE|IEDUB|Dublin, IE
IE|IEDWE|Ennistymon
IE|IEEBF|Broadford
IE|IEEKY|Easkey/Rathlee
IE|IEESB|ESB Poolbeg-Dublin
IE|IEFCW|Frank Cassin Wharf
IE|IEFEN|Fenit
IE|IEFGY|Coolock
IE|IEFID|Fiddown
IE|IEFIN|Fintona
IE|IEFOV|Foynes
IE|IEFPD|Flogas Products Drogheda
IE|IEFRW|Ford's Wharf (Topaz Energy Terminal)
IE|IEFTD|Fethard/Slade
IE|IEGGA|Glengarriff
IE|IEGOW|Gowran
IE|IEGRE|Greencastle, IE
IE|IEGRN|Greenore
IE|IEGRT|Gortahork
IE|IEGWY|Galway
IE|IEHAU|Haulbowline
IE|IEHOW|Howth
IE|IEKBS|Killybegs
IE|IEKIC|Kilcoole
IE|IEKIN|Kilronan
IE|IEKKA|Kilmokea
IE|IEKLA|Killala
IE|IEKLN|Kinsale
IE|IEKLR|Kilrush
IE|IEKNG|Kinnegad
IE|IELAR|Lurganm Armagh
IE|IELMK|Limerick
IE|IEMAG|Maghera, IE
IE|IEMAP|Marino Point
IE|IEMAR|Marshmeadows/New Ross
IE|IEMOT|Moneypoint
IE|IEMOV|Moville
IE|IEMRT|Magheraroarty
IE|IEMTL|Dublin-Marine Terminal
IE|IENAY|Newtonabbey
IE|IENET|Newport, IE
IE|IENEX|Newtown, IE
IE|IENRR|New Ross-Raheen/Roberscon
IE|IENRS|New Ross
IE|IEORK|Cork
IE|IEPAP|Parnell Place
IE|IEPAT|Pandoro Terminal
IE|IEPAW|Passage West
IE|IERAT|Rathmullan
IE|IERAV|Rossaveel, IE
IE|IERDM|Rathdrum
IE|IERDT|Ringaskiddy Deepwater Terminal
IE|IERIN|Ringaskiddy
IE|IEROE|Rosslare
IE|IEROS|Rosslare Harbour
IE|IERPT|Ringaskiddy Passenger Terminal
IE|IERRR|Kildorrery
IE|IERSM|Rossaveel, IE RSM
IE|IERTN|Ramelton
IE|IERUS|Rushbrooke
IE|IERVM|River Moy
IE|IESKL|Skull
IE|IESLI|Sligo
IE|IESNN|Shannon, IE
IE|IESNR|Stokestown/New Ross
IE|IETAR|Tarbert
IE|IETIV|Tivoli
IE|IETLK|Castlenock
IE|IETME|Tramore
IE|IETOB|Tober
IE|IETQY|Town Quays/Drogheda
IE|IETRA|Tralee
IE|IETRP|Tom Roes Point Terminal/Drogheda
IE|IEUHL|Unionhall
IE|IEWAT|Waterford
IE|IEWCQ|Waterford City Quays
IE|IEWES|Westport, IE
IE|IEWEX|Wexford
IE|IEWGI|Waterford Great Island (ESB)
IE|IEWHI|Whitegate
IE|IEWIC|Wicklow
IE|IEWIL|Wilton
IE|IEYOU|Youghal
IL|IL8UH|Gush Halav
IL|ILACR|Acre
IL|ILAKK|Akko
IL|ILAKL|Ashkelon
IL|ILAS2|Mishor Adumim
IL|ILASH|Ashdod
IL|ILAST|Ashdod Southport
IL|ILBGV|Binyamina-Giv'at Ada
IL|ILETH|Elat (Eilath)
IL|ILHAD|Hadera
IL|ILHBT|Haifa Bayport
IL|ILHFA|Haifa
IL|ILJUL|Julis
IL|ILKFV|Kfar Vitkin
IL|ILKY7|Karmei Yosef
IL|ILM8A|Magshimim
IL|ILMSP|Haifa Israel Shipyards Port
IL|ILNAB|Nabulus
IL|ILNAT|Netanya
IL|ILOFR|Ofra
IL|ILTIB|Tiberias
IL|ILTLV|Tel Aviv-Yafo
IM|IMCTN|Castletown, IM
IM|IMDGS|Douglas
IM|IMPEL|Peel
IM|IMPER|Port Erin
IM|IMPSM|Port Saint Mary, IM
IM|IMRAM|Ramsey, IM
IM|IMSAN|Santon
IN|INABG|Alibag
IN|INACH|Achra
IN|INADI|Androth Is
IN|INAIS|Amini Island
IN|INALA|Alang SBY
IN|INALF|Alleppey
IN|INAMI|Andorth Is
IN|INANG|Anijengo
IN|INANL|Arnala
IN|INATU|Attur
IN|INAZK|Azhikkal
IN|INBAW|Bawal
IN|INBBP|Bahabal Pur
IN|INBDA|Bandra
IN|INBDG|Badagara
IN|INBDH|Bhadohi
IN|INBDQ|Vadodara
IN|INBDR|Baindur
IN|INBED|Bedi
IN|INBET|Betul
IN|INBEY|Beypore
IN|INBGW|Bhagwa
IN|INBHM|Bheemunipatnam
IN|INBHU|Bhavnagar
IN|INBKT|Bankot
IN|INBLK|Belekeri
IN|INBLM|Bilimora
IN|INBLP|Belapur
IN|INBND|Banddar
IN|INBOM|Mumbai (ex Bombay)
IN|INBPQ|Pratapganj
IN|INBPT|Bangarapet
IN|INBRH|Broach
IN|INBRM|Borliai-Mandla
IN|INBRU|Bharuch
IN|INBRY|Borya
IN|INBSN|Bassain
IN|INBSR|Bulsar
IN|INBTK|Bhatkal
IN|INBTR|Bitra Is
IN|INBUD|Budge-Budge
IN|INBWN|Bhiwandi
IN|INBYT|Beyt
IN|INCAM|Cambay
IN|INCAP|Calingapatam
IN|INCAR|Carijam
IN|INCBL|Chandbali
IN|INCCJ|Kozhikode (ex Calicut)
IN|INCCU|Kolkata (ex Calcutta)
IN|INCDL|Cuddalore
IN|INCHI|Chikaballur
IN|INCHR|Chapora
IN|INCOK|Kochi, IN
IN|INCOL|Colochel
IN|INCOO|Coondapur (Ganguly)
IN|INCRN|Cornwallis
IN|INCTI|Chetlat Is
IN|INDAH|Dahej
IN|INDAM|Daman
IN|INDEG|Deogad
IN|INDHP|Dabhol Port
IN|INDHR|Dholera
IN|INDHU|Dahanu
IN|INDIG|Dighi (Pune)
IN|INDIU|Diu
IN|INDIV|Div
IN|INDMA|Dhamara
IN|INDMQ|Dhamra Port
IN|INDMT|Dharamtar
IN|INDRK|Dwarka (Rupen)
IN|INDRL|Dabolim
IN|INDSK|Dhanu-shkodi
IN|INDTW|Dantiwara
IN|INDWA|Dwarka
IN|INEKM|Ernakulam
IN|INENR|Ennore
IN|INERO|Erode
IN|INESH|Elphinstone Harbour
IN|INGAN|Gandhar
IN|INGAU|Gauhati (Panidi)
IN|INGGA|Gogha
IN|INGGV|Gangavaram
IN|INGHA|Ghogha
IN|INGND|Greater Nodia
IN|INGNO|Greater Noida
IN|INGPR|Gopalpur
IN|INGRR|Garden Reach
IN|INHAL|Haldia
IN|INHGT|Hangarkatta
IN|INHIP|Himachal Pradesh
IN|INHON|Honavar
IN|INHRN|Harnai
IN|INHWR|Honawar
IN|INHZA|Hazira Port/Surat
IN|INICD|New Delhi
IN|INIXE|Mangalore
IN|INIXJ|Jammu
IN|INIXM|Madurai
IN|INIXY|Kandla
IN|INIXZ|Port Blair
IN|INJAK|Jakhau
IN|INJBD|Jafarabad
IN|INJDA|Jodia
IN|INJDG|Jodhpur
IN|INJGD|Jaigad
IN|INJTP|Jaitapur
IN|INKAK|Kakinada
IN|INKAL|Kallai
IN|INKAR|Karur
IN|INKAT|Kattupalli
IN|INKBT|Khambhat
IN|INKDI|Kadmat Is
IN|INKDP|Kondiapetnam
IN|INKHO|Khodiyar
IN|INKIW|Kelwa
IN|INKKM|Kanyakumari
IN|INKKR|Kilakari
IN|INKKU|Jaipur-Kanakpura
IN|INKLY|Kalyan
IN|INKMB|Kumbharu
IN|INKND|Kankudy
IN|INKOD|Kodinar
IN|INKOI|Koilthottum
IN|INKOK|Koka
IN|INKON|Konarak
IN|INKPI|Kalpeni Island
IN|INKRI|Krishnapatnam
IN|INKRK|Karaikal
IN|INKRN|Karanja
IN|INKRP|Kiranpani
IN|INKRW|Karwar
IN|INKSG|Kasargod
IN|INKSH|Kelshi
IN|INKSP|Kulasekarapanam
IN|INKTD|Kotda
IN|INKTI|Kiltan Is
IN|INKTK|Toranagallu
IN|INKTP|Kattupalli Port
IN|INKTW|Koheshwar
IN|INKVI|Kavi
IN|INKVL|Kovalam
IN|INKVT|Kavaram Is
IN|INLNG|Lapanga
IN|INLPR|Leapuram
IN|INMAA|Chennai (ex Madras)
IN|INMAC|Machilipatnam
IN|INMAH|Mahe, IN
IN|INMAL|Malpe
IN|INMAP|Masulipatnam
IN|INMCI|Minicoi I
IN|INMDA|Magdalla
IN|INMDK|Mul Dwarka
IN|INMDP|Mandapam
IN|INMDV|Mandvi
IN|INMDW|Meadows
IN|INMGR|Mangrol
IN|INMHA|Mahuva
IN|INMLI|Maroli
IN|INMLP|Mallipuram
IN|INMLW|Malwan
IN|INMNR|Manori
IN|INMNW|Mandwa
IN|INMOB|Morbi
IN|INMRA|Mora, IN
IN|INMRI|Mithivirdi
IN|INMRK|Malappuram
IN|INMRM|Marmagao (Marmugao)
IN|INMRM|Marmugao (Marmagao)
IN|INMTW|Metwad
IN|INMUG|Munger
IN|INMUN|Mundra
IN|INMUR|Murad
IN|INMYB|Mayabandar
IN|INNAN|Nancowrie
IN|INNAV|Navlakhi
IN|INNDG|Nandgaon
IN|INNEE|Nindakara
IN|INNEL|Nellore
IN|INNGC|Nagercoil
IN|INNHV|Nhave
IN|INNML|New Mangalore
IN|INNPT|Nagappattinam
IN|INNSA|Jawaharlal Nehru (Nhava Sheva)
IN|INNSA|Nhava Sheva (Jawaharlal Nehru)
IN|INNTU|New Tuticorin
IN|INNVB|Navabunder
IN|INNVP|Navaspur
IN|INNVT|Nivti
IN|INNWP|Newapur
IN|INOKH|Okha
IN|INONJ|Onjal
IN|INORS|Orissa
IN|INPAN|Panaji Port
IN|INPAV|Pipavav (Victor) Port
IN|INPBD|Porbandar
IN|INPDD|Padubidri
IN|INPER|Perundurai
IN|INPID|Port Indai
IN|INPIN|Pindhara
IN|INPMB|Pamban
IN|INPNJ|Panjim
IN|INPNM|Panambur, Va Mangalore
IN|INPNN|Ponnani
IN|INPNY|Pondicherry
IN|INPPJ|Pellet Plant Jetty/Shiroda
IN|INPPT|Paradip Port
IN|INPPV|Port Pipavav
IN|INPRG|Purangad
IN|INPRN|Portonovo
IN|INPRT|Paradip Garh
IN|INPSH|Palshet
IN|INPST|Positra
IN|INPUL|Pulicat
IN|INPUR|Puri
IN|INQUI|Quilon
IN|INRAM|Rameshwaram
IN|INRED|Redi
IN|INRGT|Ranghat Bay
IN|INRJP|Rajpara/Navabunder
IN|INRJR|Rajpuri
IN|INRKG|Rajakkamangalam
IN|INRNR|Ranpar
IN|INROZ|Rozi
IN|INRRI|Raili
IN|INRTC|Ratnagiri
IN|INRVD|Revdanda
IN|INSAD|Sanathnagar
IN|INSAL|Salaya
IN|INSAM|Samalkot
IN|INSBH|Sinbhour
IN|INSHI|Shirola
IN|INSHP|Simbhour Port
IN|INSIK|Sika
IN|INSIL|Siliguri
IN|INSIM|Sima/Navabunder
IN|INSKK|Sikkim
IN|INSMR|Simor
IN|INSRV|Surasani-Yanam
IN|INSTP|Satpati
IN|INSTV|Surat
IN|INSWA|Sahnewal
IN|INSWD|Shriwardhan
IN|INTAD|Tadri
IN|INTEL|Tellicherry
IN|INTHL|Thal
IN|INTHN|Thane
IN|INTIV|Tiviri
IN|INTJA|Talaja
IN|INTKS|Tenkasi
IN|INTMP|Trombay
IN|INTNA|Thana
IN|INTND|Tondi
IN|INTNK|Tankari
IN|INTPH|Thopputhurai
IN|INTPN|Talpona
IN|INTRA|Tranquebar
IN|INTRP|Tarapur
IN|INTRV|Thiruvananthapuram (ex Trivandrum)
IN|INTUN|Tuna
IN|INTUT|Tuticorin
IN|INTYR|Tirukkadayyur
IN|INULW|Ulwa
IN|INUMB|Umbergoan
IN|INUMR|Umarsadi
IN|INURA|Uran
IN|INUTN|Uttan
IN|INVAD|Vadinar
IN|INVEN|Vengurla
IN|INVEP|Veppalodai
IN|INVIG|Vizagapatanam
IN|INVKM|Valinokkam
IN|INVNG|Vemgira
IN|INVRD|Varavda
IN|INVRU|Vadarevu
IN|INVSI|Vansi-Borsi
IN|INVSV|Varsova
IN|INVTZ|Visakhapatnam
IN|INVVA|Veraval
IN|INVYD|Vijaydurg
IN|INVZJ|Vazhinjam
IN|INWAD|Wada, IN
IN|INZUM|Tumkur
IQ|IQALF|Abu Al Fulus
IQ|IQASD|Al Asad
IQ|IQBGW|Baghdad
IQ|IQBSR|Basra
IQ|IQFAO|Fao, IQ
IQ|IQHIL|Al Hillah
IQ|IQIKD|Iskandariyha
IQ|IQKAR|Karbala
IQ|IQKAZ|Khor al Zubair
IQ|IQKHA|Khor Al Amaya
IQ|IQKIK|Kirkuk
IQ|IQMAB|Basrah Oil Terminal
IQ|IQMAN|Mandali
IQ|IQNAS|Najat
IQ|IQNJF|Najaf
IQ|IQNSR|Nasiriyah
IQ|IQOSM|Mosul (Ak Mawsil)
IQ|IQSAM|Samarra'
IQ|IQTJI|Taji
IQ|IQTQD|Al Taqaddum
IQ|IQUQR|Umm Qasr Port
IQ|IQZAO|Zakho
IR|IRABD|Abadan
IR|IRAMD|Bandar Amirabad
IR|IRAMP|Amir Abad Pt
IR|IRASA|Asaluyeh
IR|IRAZD|Yazd
IR|IRBAH|Bandar Assaluyeh
IR|IRBAM|Amirabad
IR|IRBAZ|Bandar-e Anzali
IR|IRBIK|Imam Khomeini Pt/ Mahshahr City
IR|IRBKK|Bandar-e Emam Khomeyni
IR|IRBKM|Bandar Khomeini
IR|IRBMR|Bandar Mashur
IR|IRBND|Bandar Abbas
IR|IRBPA|Bandare Parsian
IR|IRBRG|Bandar-e Gaz
IR|IRBSR|Bandar Shahid Rajaee
IR|IRBUZ|Bushehr
IR|IRCYT|Soroosh (Cyrus) Terminal
IR|IRDAY|Dayyer
IR|IRFKR|Freidoon Kenar
IR|IRIFN|Isfahan
IR|IRIMH|Imam Hasan
IR|IRKAS|Kashan
IR|IRKAV|Kuvei
IR|IRKHK|Khark Island
IR|IRKHO|Khorramshahr
IR|IRKSH|Kermanshah (Bakhtaran)
IR|IRLIN|Lingah
IR|IRLVP|Lavan
IR|IRMRX|Bandar-e Mah Shahr
IR|IRNEK|Bandar Neka
IR|IRNKA|Neka
IR|IRNSH|Now Shahr
IR|IRRBA|Ras Bahrgan
IR|IRSBR|Shahid Bahonar
IR|IRSIX|Sari
IR|IRSRA|Sarooj Anchorage
IR|IRSRP|Shahid Rajaee Pt/Bandar Abbas
IR|IRSXI|Sirri Island
IR|IRSYZ|Shiraz
IR|IRTBZ|Tabriz
IR|IRTMB|Tombak
IR|IRZBR|Chah Bahar
IS|ISAKR|Akranes
IS|ISAKU|Akureyri
IS|ISASS|Arskogssandur
IS|ISBAK|Bakkafjordur
IS|ISBGJ|Borgarfjordur eystri
IS|ISBIL|Bildudalur - hofn
IS|ISBLO|Blonduos
IS|ISBOI|Bordeyri
IS|ISBOL|Bolungarvik
IS|ISBOR|Borgarnes
IS|ISBRE|Breiddalsvik
IS|ISBRJ|Brjanslakur
IS|ISBUD|Budardalur
IS|ISDAL|Dalvik
IS|ISDJU|Djupivogur
IS|ISDPV|Djupavik
IS|ISDRA|Drangsnes
IS|ISESK|Eskifjordur - hofn
IS|ISFAS|Faskrudsfjordur
IS|ISFEY|Flatey
IS|ISFLA|Flateyri
IS|ISGRB|Gardabaer
IS|ISGRD|Gardur
IS|ISGRE|Grenivik
IS|ISGRF|Grundarfjordur
IS|ISGRI|Grindavik
IS|ISGRT|Grundartangi
IS|ISGUF|Gufunes/Reykjavik
IS|ISHAF|Hafnarfjordur
IS|ISHEL|Helguvik
IS|ISHFN|Hofn, Hornafjordur
IS|ISHJA|Hjalteyri
IS|ISHNR|Hafnir
IS|ISHOF|Hofsos
IS|ISHRI|Hrisey
IS|ISHUS|Husavik - hofn
IS|ISHVM|Hvammstangi
IS|ISHVR|Midsandur
IS|ISISA|Isafjordur - hofn
IS|ISKEV|Keflavikurkaupstadur
IS|ISKJF|Skerjafjordur
IS|ISKOP|Kopasker - hofn
IS|ISKOV|Kopavogur
IS|ISKRO|Krokfjardarnes
IS|ISLAN|Landeyjahofn
IS|ISLSA|Litli Sandur
IS|ISMJH|Mjoeyrarhofn
IS|ISMJO|Mjofjordur
IS|ISMOS|Mosfellsbaer
IS|ISNES|Neskaupstadur
IS|ISNJA|Njardvik
IS|ISNOU|Nordurfjordur
IS|ISOLF|Olafsfjordur
IS|ISOLV|Olafsvik
IS|ISOSP|Ospakseyri
IS|ISPAT|Patreksfjordur - hofn
IS|ISRAU|Raufarhofn
IS|ISREY|Reykjavik
IS|ISRFJ|Reydarfjordur
IS|ISRHA|Reykholar
IS|ISRIF|Rif-Hellisandur
IS|ISSAN|Sandgerdi
IS|ISSAU|Saudarkrokur - hofn
IS|ISSEY|Seydisfjordur
IS|ISSIG|Siglufjordur - hofn
IS|ISSKA|Skagastrond
IS|ISSTD|Stodhvarfjordur
IS|ISSTR|Straumsvik
IS|ISSTY|Stykkisholmur - hofn
IS|ISSUD|Sudureyri/Sugandafjord
IS|ISSUV|Sudavik
IS|ISSVA|Svalbardseyri
IS|ISTAL|Talknafjordur/Sveinseyri
IS|ISTEY|Thingeyri
IS|ISTHH|Thorlakshofn
IS|ISTHN|Tjorneshofn
IS|ISTHO|Thorshofn
IS|ISVES|Vestmannaeyjar - hofn
IS|ISVOG|Vogar
IS|ISVPN|Vopnafjordur
IT|ITAAS|Marina di Davoli
IT|ITACL|Aci Castello
IT|ITACT|Aci Trezza
IT|ITADA|Andora
IT|ITAEL|Castel Volturno
IT|ITAGP|Agropoli
IT|ITAHO|Alghero
IT|ITALI|Alicudi
IT|ITALS|Alassio
IT|ITAMA|Amalfi
IT|ITAMN|Santa Maria Navarrese
IT|ITAMT|Amantea
IT|ITANZ|Anzio
IT|ITAOA|Paola
IT|ITAOI|Ancona
IT|ITAOL|Acciaroli
IT|ITAOR|Caorle
IT|ITATA|Arma di Taggia
IT|ITATI|Castiglioncello
IT|ITATX|Arbatax
IT|ITAUG|Augusta, IT
IT|ITAVO|Avola
IT|ITAZA|Arenzano
IT|ITB8D|Bardello
IT|ITBAI|Baia
IT|ITBCB|Bagnara Calabra
IT|ITBCE|Bisceglie
IT|ITBDS|Brindisi
IT|ITBGH|Bordighera
IT|ITBLA|Bellaria
IT|ITBLN|Bagnoli
IT|ITBLT|Barletta
IT|ITBMA|Bovalino Marina
IT|ITBMT|Belvedere Marittimo
IT|ITBNC|Bianco
IT|ITBOA|Bosa
IT|ITBRI|Bari
IT|ITBVM|Bova Marina
IT|ITCAG|Cagliari
IT|ITCAS|Castellammare di Stabia
IT|ITCCB|Cape Carbonara
IT|ITCCL|Cattolica
IT|ITCCQ|Cetraro
IT|ITCEC|Cecina
IT|ITCEQ|Castiglione della Pescaia
IT|ITCEV|Cervia
IT|ITCFU|Cefalu
IT|ITCGC|Corigliano Calabro
IT|ITCHI|Chioggia
IT|ITCHX|Chiavari
IT|ITCLF|Carloforte
IT|ITCLS|Calasetta
IT|ITCML|Casamicciola Terme
IT|ITCNT|Cesenatico
IT|ITCOQ|Capo d'Orlando
IT|ITCPA|Capraia
IT|ITCPM|Cupra Marittima
IT|ITCPN|Copanello
IT|ITCRQ|Castro Marina
IT|ITCRT|Cariati
IT|ITCRV|Crotone
IT|ITCTA|Catania
IT|ITCTK|Castelsardo
IT|ITCTR|Castellammare del Golfo
IT|ITCVV|Civitavecchia
IT|ITCVX|Cavo
IT|ITDIA|Diamante, IT
IT|ITDNO|Duino
IT|ITFAL|Falconara
IT|ITFAO|Fano
IT|ITFAV|Favignana
IT|ITFCO|Fiumicino
IT|ITFCO|Fiumicino Apt/Roma
IT|ITFCV|Foce Varano
IT|ITFGE|Fregene
IT|ITFME|Francavilla al Mare
IT|ITFNL|Finale Ligure
IT|ITFOL|Follonica
IT|ITFOM|Formia
IT|ITFOR|Isolotto Formica
IT|ITFPO|Filicudi Porto
IT|ITFRD|Forio
IT|ITFSA|Fusina
IT|ITGAE|Gaeta
IT|ITGAI|Golfo Aranci
IT|ITGAL|Gallipoli
IT|ITGEA|Gela
IT|ITGIA|Giardini Naxos
IT|ITGII|Giannutri
IT|ITGIT|Gioia Tauro
IT|ITGLJ|Camogli
IT|ITGMA|Gabicce Mare
IT|ITGOA|Genova
IT|ITGOO|Goro
IT|ITGOR|Gorgona
IT|ITGRD|Grado
IT|ITGSV|Rosignano Solvay
IT|ITGUI|Giulianova
IT|ITGVZ|Giovinazzo
IT|ITGZS|Anguillara Sabazia
IT|ITICA|Torvaianica
IT|ITIDF|Isola delle Femmine
IT|ITIDG|Isola del Giglio
IT|ITIMP|Imperia
IT|ITIOA|Civitanova Marche
IT|ITIOI|Maiori
IT|ITISB|Pier Isab
IT|ITISH|Ischia
IT|ITISN|Isola Asinara
IT|ITISS|Isola Santo Stefano
IT|ITITI|Sistiana
IT|ITJLO|Iesolo
IT|ITLAD|Ladispoli
IT|ITLAE|Lacco Ameno
IT|ITLAW|Lavagna
IT|ITLEA|Scalea
IT|ITLEC|Leuca
IT|ITLEN|Levanto
IT|ITLER|Lerici
IT|ITLES|Lesina
IT|ITLEV|Levanzo
IT|ITLIC|Licata
IT|ITLIP|Lipari
IT|ITLIU|Linosa
IT|ITLIV|Livorno
IT|ITLLT|Savelletri
IT|ITLMP|Lampedusa
IT|ITLOA|Loano
IT|ITLSD|Lignano Sabbiadoro
IT|ITM2R|Marina di Ragusa
IT|ITMAH|Marina di Ginosa
IT|ITMAJ|Marano Lagunare
IT|ITMAM|Marciana Marina
IT|ITMAZ|Mazara del Vallo
IT|ITMDA|La Maddalena
IT|ITMDC|Marina di Carrara
IT|ITMDW|Margherita di Savoia
IT|ITMFR|Manfredonia
IT|ITMGE|Marina Grande
IT|ITMIM|Mili Marina
IT|ITMIS|Misano Adriatico
IT|ITMIT|Marina di Camerota
IT|ITMLB|Marina della Lobra
IT|ITMLS|Montalto di Castro
IT|ITMLU|Massa Lubrense
IT|ITMLZ|Milazzo
IT|ITMMO|Marettimo
IT|ITMND|Mondello, Palermo
IT|ITMNF|Monfalcone
IT|ITMNP|Monopoli
IT|ITMNU|Marinella di Selinunte
IT|ITMOL|Molfetta
IT|ITMPA|Marina di Pisa
IT|ITMPS|Melito di Porto Salvo
IT|ITMRA|Marsala
IT|ITMRM|Ciro Marina
IT|ITMRP|Marina di Campo
IT|ITMSB|Marina di Pisciotta
IT|ITMSD|Marina di Grosseto
IT|ITMSN|Messina
IT|ITMTH|Meta
IT|ITNAP|Napoli
IT|ITNCT|San Cataldo
IT|ITNGA|Sperlonga
IT|ITNIG|Cannigione
IT|ITNLI|Noli
IT|ITNNE|Cala Gonone
IT|ITNSR|Nova Siri
IT|ITNTA|Sant'Antioco
IT|ITNTE|Sestri Levante
IT|ITNTT|Nettuno
IT|ITNUM|Numana
IT|ITOBT|Orbetello
IT|ITODB|Mola di Bari
IT|ITODG|Mondragone
IT|ITOGN|Ognina
IT|ITOLB|Olbia
IT|ITONE|Oneglia
IT|ITORL|Porticello
IT|ITOTN|Ortona
IT|ITOTO|Otranto
IT|ITOZI|Pozzillo
IT|ITPAN|Panarea
IT|ITPAU|Palau
IT|ITPAZ|Porto Azzurro
IT|ITPCE|Porto Cervo
IT|ITPCH|Peschici
IT|ITPCN|Porto Conte Torre Nuova
IT|ITPDI|Porto d'Ischia
IT|ITPED|Pedaso
IT|ITPEM|Porto Empedocle
IT|ITPES|Pesaro
IT|ITPFE|Portoferraio
IT|ITPFX|Porto Foxi (Sarroch)
IT|ITPFX|Sarroch (Porto Foxi)
IT|ITPGA|Porto Garibaldi
IT|ITPGL|Portigliola
IT|ITPIA|Pianosa
IT|ITPIM|Praia a Mare
IT|ITPIO|Piombino
IT|ITPIZ|Pizzo
IT|ITPLI|Porto Lignano
IT|ITPLN|Palinuro
IT|ITPMA|Marghera
IT|ITPMM|Palmi
IT|ITPMO|Palermo
IT|ITPMZ|Porto Maurizio
IT|ITPNG|Porto Nogaro
IT|ITPNL|Pantelleria
IT|ITPNZ|Ponza
IT|ITPOM|Pomezia
IT|ITPOQ|Porto Viro
IT|ITPOS|Positano
IT|ITPOZ|Pozzuoli
IT|ITPPF|Porto Palo
IT|ITPPL|Portopalo
IT|ITPPT|Porto Tolle
IT|ITPRF|Porto Recanati
IT|ITPRH|Sapri
IT|ITPRJ|Capri
IT|ITPRL|Priolo Gargallo
IT|ITPRO|Procida
IT|ITPRR|Piano di Sorrento
IT|ITPRW|Portovenere
IT|ITPSR|Pescara
IT|ITPSS|Porto Santo Stefano
IT|ITPTC|Portici
IT|ITPTF|Portofino
IT|ITPTH|Porto Ercole
IT|ITPTI|Patti
IT|ITPTO|Porto Torres
IT|ITPUC|Punta Cugno
IT|ITPVE|Portoscuso (Porto Vesme)
IT|ITPVT|Porto Levante
IT|ITPZL|Pozzallo
IT|ITQMM|Marina di Massa
IT|ITQOS|Oristano
IT|ITRAN|Ravenna
IT|ITRCE|Riccione
IT|ITREC|Recco
IT|ITREG|Reggio di Calabria
IT|ITRGG|Rodi Garganico
IT|ITRIN|Rinella
IT|ITRMA|Rio Marina
IT|ITRMG|Rio Maggiore
IT|ITRMI|Rimini
IT|ITRNS|Spotorno
IT|ITROC|Roccella Ionica
IT|ITRPO|Rapallo
IT|ITRPT|Riposto
IT|ITRRO|Sorrento
IT|ITRRV|Sferracavallo
IT|ITRSM|Monterosso al Mare
IT|ITRTS|Riva Trigoso
IT|ITRTT|Marotta
IT|ITSAL|Salerno
IT|ITSAT|Sant' Antioco
IT|ITSCK|Sciacca
IT|ITSCO|Scoglitti
IT|ITSDB|San Benedetto del Tronto
IT|ITSEG|Senigallia
IT|ITSFE|San Felice Circeo
IT|ITSFM|Santa Foca di Melendugno
IT|ITSID|Siderno Marina
IT|ITSIG|Porto San Giorgio
IT|ITSIR|Siracusa
IT|ITSLA|Santa Marina Salina
IT|ITSLC|Saline, Reggio Calabria
IT|ITSLL|Scilla
IT|ITSLV|Silvi Marina
IT|ITSMA|Santa Marinella
IT|ITSMK|Santa Maria di Castellabate
IT|ITSML|Santa Margherita Ligure
IT|ITSNR|Terrasini
IT|ITSOO|Soverato
IT|ITSPA|Santa Panagia
IT|ITSPE|La Spezia
IT|ITSRE|San Remo
IT|ITSRH|Scario
IT|ITSSF|Santo Stefano al Mare
IT|ITSTE|Santa Teresa di Gallura
IT|ITSTR|Stromboli
IT|ITSVC|San Vito lo Capo
IT|ITSVN|Savona
IT|ITTAA|Cetara
IT|ITTAL|Talamone
IT|ITTAO|Taormina
IT|ITTAR|Taranto
IT|ITTCC|Trebisacce
IT|ITTCS|Torre Cesarea
IT|ITTEA|Maratea
IT|ITTEF|Santo Stefano di Camastra
IT|ITTGR|Torregrande
IT|ITTGV|Torre Gaveta
IT|ITTLY|Porto San Vitale
IT|ITTMI|Termoli
IT|ITTMT|Isole Tremiti
IT|ITTNI|Trani
IT|ITTOA|Torre Annunziata
IT|ITTPS|Trapani
IT|ITTRC|Terracina
IT|ITTRH|Torre Faro
IT|ITTRI|Termini Imerese
IT|ITTRS|Trieste
IT|ITTRU|Torre San Giovanni d'Ugento
IT|ITTTN|Stintino
IT|ITTVC|Torviscosa
IT|ITUGG|Muggia
IT|ITULE|Zaule
IT|ITURI|Scauri
IT|ITUST|Ustica
IT|ITVCE|Venezia
IT|ITVDA|Vada
IT|ITVDL|Vado Ligure
IT|ITVEN|Ventimiglia
IT|ITVIA|Viareggio
IT|ITVIE|Vieste
IT|ITVSG|Villa San Giovanni, Calabria
IT|ITVSO|Vasto
IT|ITVT3|Villafranca Tirrena
IT|ITVTI|Voltri
IT|ITVTT|Ventotene
IT|ITVUL|Vulcano porto
IT|ITVVA|Vibo Valentia
IT|ITVZN|Vernazza
IT|ITXXX|RIS Inland waterways, IT
IT|ITZQQ|Polignano a Mare
JE|JESAB|Saint Aubin
JE|JESCJ|Saint Clement, JE
JE|JESTH|Saint Helier, JE
JM|JMALP|Alligator Pond
JM|JMBLR|Black River
JM|JMBWN|Bowden
JM|JMFMH|Falmouth, JM
JM|JMKIN|Kingston, JM
JM|JMMBJ|Montego Bay
JM|JMOCJ|Ocho Rios
JM|JMORC|Oracabessa
JM|JMPEV|Port Esquivel
JM|JMPHE|Port Henderson
JM|JMPKS|Port Kaiser
JM|JMPMO|Port Morant
JM|JMPOT|Port Antonio
JM|JMPRH|Port Rhoades
JM|JMPRO|Port Royal
JM|JMRIB|Rio Bueno
JM|JMROP|Rocky Point, JM
JM|JMSAW|Saint Ann's Bay
JM|JMSLM|Savanna-la-Mar
JM|JMSRI|Salt River
JO|JOAQJ|Al 'Aqabah
JO|JODAH|Abu Alandah
JP|JPAAM|Ama, Shimane
JP|JPABA|Abashiri
JP|JPABO|Aboshi/Himeji
JP|JPABS|Abohshita
JP|JPABT|Abuto
JP|JPABU|Aburatsu
JP|JPACH|Ajisu
JP|JPADE|Ade
JP|JPADO|Ado, JP
JP|JPAFG|Akitafunagawa
JP|JPAGJ|Aguni
JP|JPAGN|Agenosho
JP|JPAGR|Agonoura
JP|JPAGS|Ageshima
JP|JPAIA|Ainouraaoki/Naru
JP|JPAIG|Aki-gun/Hiroshima
JP|JPAII|Aio
JP|JPAIK|Aikawa, Niigata
JP|JPAIM|Aishima
JP|JPAIN|Ainoura/Sasebo
JP|JPAIO|Aioi
JP|JPAIW|Aikawa, Nagasaki
JP|JPAIZ|Aizu, Kumamoto
JP|JPAJI|Aji
JP|JPAJK|Ajigasawa
JP|JPAJN|Ajino
JP|JPAJR|Ajiro, Shizuoka
JP|JPAJX|Aja
JP|JPAKA|Akashi
JP|JPAKB|Akohbaru
JP|JPAKD|Akadomari
JP|JPAKE|Akkeshi
JP|JPAKG|Akakina
JP|JPAKH|Akehama
JP|JPAKI|Aikakita
JP|JPAKK|Akasaki, Kumamoto
JP|JPAKM|Akamizu
JP|JPAKN|Akune
JP|JPAKO|Akoh
JP|JPAKT|Akitsu
JP|JPAKW|Azako
JP|JPAKZ|Aika
JP|JPAMA|Amagasaki
JP|JPAMG|Asamogawa
JP|JPAMI|Atami
JP|JPAMJ|Amaji
JP|JPAMM|Ama, Hyogo
JP|JPAMR|Arimura
JP|JPAMS|Amasaki
JP|JPAMT|Amatsuke
JP|JPAMU|Amura
JP|JPAMX|AmagasakiNishinomiyaAshiya
JP|JPAMY|Amiya
JP|JPANA|Anan
JP|JPANB|Anbo
JP|JPANE|Anegasaki
JP|JPANM|Anamizu
JP|JPAOE|Aoe
JP|JPAOG|Aogashima
JP|JPAOI|Aoki
JP|JPAOJ|Aomori
JP|JPAOK|Aokata
JP|JPAOM|Omi, JP
JP|JPAON|Aonae
JP|JPAOS|Aoshima
JP|JPAPP|Koshi
JP|JPARA|Arari
JP|JPARG|Amurogama
JP|JPARI|Ariake, Tokyo
JP|JPARK|Arikawa
JP|JPARO|Arao
JP|JPARZ|Arouzu
JP|JPASA|Asa
JP|JPASB|Ashibe
JP|JPASH|Ashinoura
JP|JPASI|Asahimachi
JP|JPASJ|Amamioshima
JP|JPASK|Akasaki, Tottori
JP|JPASM|Asami
JP|JPASR|Ashizuri
JP|JPAST|Ashitoku
JP|JPASU|Kasuya
JP|JPASW|Asakawa
JP|JPASZ|Ashiya, Fukuoka
JP|JPATA|Ataka
JP|JPATK|Atsuki
JP|JPATM|Atsumi
JP|JPATT|Atatajima
JP|JPAUI|Asakuchi
JP|JPAWA|Awa
JP|JPAWM|Awashimanishi
JP|JPAWS|Awashima
JP|JPAWZ|Awazu
JP|JPAXT|Akita
JP|JPAXZ|Zushi
JP|JPAYU|Ayukawa
JP|JPAZJ|Ajiro, Tottori
JP|JPAZR|Ajiro, Okayama
JP|JPAZU|Azu
JP|JPBDM|Bohdomari
JP|JPBEP|Beppu, Shimane
JP|JPBFS|Beppushinko
JP|JPBIZ|Bizen
JP|JPBKW|Shibukawa, JP
JP|JPBOM|Boma, JP
JP|JPBPU|Beppu, Oita
JP|JPBYO|Byobu
JP|JPCHB|Chiba
JP|JPCHF|Chofu
JP|JPCHG|Chigasaki
JP|JPCHH|Chichii
JP|JPCHI|China
JP|JPCHK|Chikubushima
JP|JPCHO|Choshi
JP|JPCHT|Chitose, Hiroshima
JP|JPCHU|Churui
JP|JPCHW|Chimu Wan
JP|JPCIO|Chio
JP|JPCJU|Chiju
JP|JPCKM|Chikumi
JP|JPCNS|Chinase
JP|JPCTA|Chita
JP|JPCYU|Chiryu
JP|JPCYZ|Chiyozaki
JP|JPDAT|Date
JP|JPDSR|Dohshiro
JP|JPDTU|Daito
JP|JPDZK|Dohzaki
JP|JPEBI|Ebito
JP|JPEGO|Ego
JP|JPEGS|Eigashima
JP|JPEII|Ei
JP|JPEIS|Eishi
JP|JPEJM|Ejima
JP|JPEKZ|Enokizu
JP|JPEMM|Erimo
JP|JPEMU|Emukae
JP|JPENA|Ena
JP|JPENH|Enohama
JP|JPENN|En
JP|JPENO|Enoura, Shizuoka
JP|JPENR|Enoura, Kagawa
JP|JPESI|Esashi/Hiyama
JP|JPESK|Esaki
JP|JPESM|Eshima
JP|JPESS|Esashi/Soya
JP|JPETA|Etajima
JP|JPETM|Etomo
JP|JPEZA|Ezaki
JP|JPFAE|Fukae, Nagasaki
JP|JPFCM|Fuchinomoto
JP|JPFGS|Fugusaki
JP|JPFGW|Futagawa
JP|JPFHR|Furubira
JP|JPFJN|Fujino
JP|JPFKD|Fukuda
JP|JPFKE|Fukue, Aichi
JP|JPFKH|Fukae, Hiroshima
JP|JPFKI|Fukai
JP|JPFKJ|Fukui
JP|JPFKK|Fukaura, Aomori
JP|JPFKM|Fukushima, Nagasaki
JP|JPFKR|Fukaura, Ehime
JP|JPFKU|Fukushima, Hokkaido
JP|JPFKY|Fukuyama, Hiroshima
JP|JPFMD|Futamado
JP|JPFMS|Fukushima, Miyazaki
JP|JPFMT|Futamata, Kagoshima
JP|JPFNA|Funaya
JP|JPFNB|Funabashi
JP|JPFND|Funadomari
JP|JPFNK|Funagawa
JP|JPFNR|Funaura
JP|JPFNS|Funakoshi
JP|JPFNU|Funauki
JP|JPFNZ|Funazu
JP|JPFRA|Fukura, Hyogo
JP|JPFRE|Furue, Nagasaki
JP|JPFRI|Fukari
JP|JPFRJ|Fukuura, Ishikawa
JP|JPFRK|Furuike
JP|JPFRM|Furue, Miyazaki
JP|JPFRS|Furusato, Nagasaki
JP|JPFRU|Furue, Kagoshima
JP|JPFRX|Furue, Ehime
JP|JPFSH|Funakakushi
JP|JPFSK|Fushiki
JP|JPFST|Furusato, Kagoshima
JP|JPFTE|Futae
JP|JPFTG|Futago
JP|JPFTM|Futenma
JP|JPFTS|Futtsu, Chiba
JP|JPFTT|Futamata, Shimane
JP|JPFTX|Fushikitoyama
JP|JPFUA|Fukuura, Kumamoto
JP|JPFUE|Fuke
JP|JPFUJ|Fukue, Nagasaki
JP|JPFUM|Fukami
JP|JPFUO|Fukuro
JP|JPFUR|Fukuura, Ehime
JP|JPFUU|Fukura, Kagoshima
JP|JPFUW|Fukawa
JP|JPFYM|Fukuyama, Kagoshima
JP|JPGAM|Gamagori
JP|JPGKA|Gushikawa
JP|JPGKB|Gohnokubi
JP|JPGKN|Gokan
JP|JPGKS|Gokasho
JP|JPGNG|Gunge
JP|JPGNW|Ginowan
JP|JPGOI|Goi/Ichihara
JP|JPGON|Gonoura
JP|JPGOO|Gobo Wakayama
JP|JPGOT|Gohtsu
JP|JPGPT|Gendentokai
JP|JPGTK|Kitanagoya
JP|JPGTO|Goto, JP
JP|JPHAA|Hami
JP|JPHAB|Habu, Hiroshima
JP|JPHAD|Heda
JP|JPHAE|Haenohama
JP|JPHAG|Hagi
JP|JPHAH|Hashima
JP|JPHAI|Haiki
JP|JPHAM|Hamasarufutsu
JP|JPHAN|Hannan
JP|JPHAR|Hara
JP|JPHAS|Hashihama
JP|JPHAU|Habu, Tokyo
JP|JPHBB|Habu, Yamaguchi
JP|JPHBK|Hibikishinko
JP|JPHBO|Haboro
JP|JPHBR|Hiburi
JP|JPHDA|Handa
JP|JPHDK|Hidaka
JP|JPHDO|Himedo
JP|JPHEA|Hiketa
JP|JPHED|Hetono
JP|JPHEI|Henza
JP|JPHES|Hesaki
JP|JPHET|Heta
JP|JPHGH|Higashihazu
JP|JPHGN|Higashisonogi-Gun Cho
JP|JPHGO|Hachigo
JP|JPHGS|Ohshima/Hagi
JP|JPHGU|Hirugaura
JP|JPHHE|Hachinohe
JP|JPHHH|Higashinohama
JP|JPHHM|Hohomi
JP|JPHHR|Higashiharima
JP|JPHIA|Hiagari/Kitakiushu
JP|JPHIB|Hibi
JP|JPHIC|Hitachinaka
JP|JPHIE|Hikone
JP|JPHIG|Higashishioya
JP|JPHII|Hirasaki
JP|JPHIJ|Hiroshima
JP|JPHIK|Hiki
JP|JPHIM|Himeji
JP|JPHIN|Hinase
JP|JPHIO|Higashi-Ogishima
JP|JPHIR|Hiroo
JP|JPHIS|Hikoshima
JP|JPHIU|Hiratsuka
JP|JPHIZ|Hizenohshima
JP|JPHJA|Honjima
JP|JPHJI|Hiji
JP|JPHJM|Hamajima
JP|JPHJO|Hojo
JP|JPHJR|Hamajiri
JP|JPHJT|Hirota, Kagoshima
JP|JPHKD|Hakodate
JP|JPHKJ|Hamasaka
JP|JPHKK|Hyakkan
JP|JPHKM|Honkushima
JP|JPHKN|Hekinan
JP|JPHKR|Hikari
JP|JPHKS|Hakatashima
JP|JPHKT|Hakata/Fukuoka
JP|JPHKU|Hakoura
JP|JPHKW|Hamakanaya
JP|JPHKZ|Hikozaki
JP|JPHMA|Hishima
JP|JPHMC|Hamochi
JP|JPHMD|Hamada
JP|JPHMG|Hamaguri
JP|JPHMH|Himeshima
JP|JPHMI|Hatami
JP|JPHMJ|Himi
JP|JPHMK|Himekawa
JP|JPHMM|Hamamatsu
JP|JPHMN|Hamana
JP|JPHMR|Hamura
JP|JPHMS|Himosashi
JP|JPHMT|Hikimoto
JP|JPHMW|Hamawaki
JP|JPHMX|Hamasaki
JP|JPHNE|Hane
JP|JPHNG|Hinagu
JP|JPHNJ|Honjo, Kyoto
JP|JPHNK|Hanasaki
JP|JPHNN|Honmoku
JP|JPHNR|Himenoura
JP|JPHNS|Hinoshima
JP|JPHNY|Hanyu
JP|JPHNZ|Hinozu
JP|JPHOD|Hondo
JP|JPHOF|Hofu
JP|JPHON|Honjo, Akita
JP|JPHOS|Hoshika, Saga
JP|JPHOT|Hotokegaura
JP|JPHPP|Hoppozaki
JP|JPHRA|Hirao
JP|JPHRD|Hirado
JP|JPHRE|Horie
JP|JPHRH|Hirohata
JP|JPHRI|Horikappu
JP|JPHRJ|Hirai
JP|JPHRK|Hirakata
JP|JPHRM|Haramachi
JP|JPHRO|Hiro
JP|JPHRR|Hirara
JP|JPHRS|Hirase
JP|JPHRU|Hiroura
JP|JPHRW|Hiraiwa
JP|JPHSG|Saga
JP|JPHSH|Hashi
JP|JPHSI|Hoshika, Nagasaki
JP|JPHSK|Hamasako
JP|JPHSM|Hososhima
JP|JPHSN|Hisanohama
JP|JPHSR|Hashirajima
JP|JPHSS|Hase
JP|JPHSU|Hamasuki
JP|JPHSW|Hirasawa
JP|JPHTA|Hirota, Iwate
JP|JPHTC|Hitachi
JP|JPHTK|Hitakatsu
JP|JPHTM|Futami, Tokyo
JP|JPHTO|Hatoma
JP|JPHTS|Hitsushima
JP|JPHTT|Hata
JP|JPHUD|Hoda
JP|JPHUR|Hannoura
JP|JPHUT|Futami, Niigata
JP|JPHWA|Hamatsuwaki
JP|JPHWS|Hiwasa
JP|JPHYG|Hyugadomari
JP|JPHYK|Hayakawa
JP|JPHYM|Hayama
JP|JPHYR|Hyakunoura
JP|JPHYS|Hisayoshi
JP|JPHYT|Hayato
JP|JPIBR|Iburi
JP|JPIBS|Ibusuki
JP|JPICD|Icchoda
JP|JPICH|Ichihara
JP|JPICK|Ichikawa
JP|JPICO|Ichikikushikino
JP|JPICW|Ishikariwan Shinko
JP|JPIDA|Iida
JP|JPIDJ|Indohji
JP|JPIDM|Iwayadomari
JP|JPIEJ|Iejima/Okinawa
JP|JPIER|Ieura
JP|JPIES|Ieshima, Hyogo
JP|JPIGO|Igo
JP|JPIGR|Imagire
JP|JPIHA|Niihama
JP|JPIHO|Ihota
JP|JPIIB|Iibi
JP|JPIII|Ii
JP|JPIIN|Nishinoomote
JP|JPIKA|Ikeda, Kagawa
JP|JPIKC|Ikuchi
JP|JPIKD|Ikeda, Wakayama
JP|JPIKE|Ikeshima
JP|JPIKJ|Isshiki
JP|JPIKK|Ikitsuki
JP|JPIKN|Ikina
JP|JPIKR|Ikara
JP|JPIKT|Ikata
JP|JPIKU|Ikunohama
JP|JPIKW|Ishikawa
JP|JPIMA|Imafuku
JP|JPIMB|Imabari
JP|JPIMI|Imari
JP|JPIMM|Imi
JP|JPIMT|Imazato
JP|JPIMZ|Imazu
JP|JPINA|Ina
JP|JPIND|Inonada
JP|JPINE|Ine
JP|JPING|Inugaura
JP|JPINK|Inokushi, Oita
JP|JPINO|Inobe
JP|JPINR|Inatori
JP|JPINS|Innoshima
JP|JPINT|Iinoseto
JP|JPINZ|Inujima
JP|JPIOU|Iwojima, Kagoshima
JP|JPIRK|Irago
JP|JPISA|Issai
JP|JPISB|Ishiba
JP|JPISC|Ishiwaki
JP|JPISD|Ishida
JP|JPISE|Ise
JP|JPISG|Ishigaki
JP|JPISH|Ishima
JP|JPISI|Ishikari
JP|JPISK|Iseki
JP|JPISM|Ishinomaki
JP|JPISU|Isuwan
JP|JPISX|Isozaki
JP|JPISY|Isahaya
JP|JPITJ|Itoh, Shizuoka
JP|JPITK|Itako
JP|JPITO|Itozaki
JP|JPITS|Itsukushima
JP|JPITU|Itoh, Shimane
JP|JPIUH|Inokuchi, Ehime
JP|JPIWA|Iwamatsu
JP|JPIWG|Iwagi,Ehime
JP|JPIWH|Iwafune
JP|JPIWI|Iwaki
JP|JPIWK|Iwakuni
JP|JPIWN|Iwanai
JP|JPIWT|Iwojima, Nagasaki
JP|JPIWY|Iwaya
JP|JPIYA|Iya
JP|JPIYM|Iyomishima
JP|JPIYO|Iyo
JP|JPIZH|Izuhara
JP|JPIZI|Izumi, Nagasaki
JP|JPIZM|Izumi, Aichi
JP|JPIZO|Izumo
JP|JPIZS|Izumisano
JP|JPIZU|Izuka
JP|JPIZW|Inazawa
JP|JPJKT|Kotoura
JP|JPJKW|Jokawauchi
JP|JPJON|Jonoshita
JP|JPJTS|Joetsu
JP|JPKAA|Kada
JP|JPKAB|Kabanoki
JP|JPKAC|Kasaura
JP|JPKAD|Kaita
JP|JPKAE|Kashimae
JP|JPKAF|Kafuri
JP|JPKAG|Kawarago
JP|JPKAH|Kamihira
JP|JPKAI|Kainan
JP|JPKAJ|Kama, Shimane
JP|JPKAM|Kametoku
JP|JPKAN|Karuno
JP|JPKAO|Kashino
JP|JPKAR|Karatsu
JP|JPKAT|Katsuura, Wakayama
JP|JPKAU|Kasumigaura
JP|JPKAW|Kawauchi
JP|JPKAX|Komoe
JP|JPKAZ|Kaizaki
JP|JPKBA|Katasoba
JP|JPKBI|Kobui
JP|JPKBK|Kafuka
JP|JPKBM|Kabashima
JP|JPKBR|Kubura
JP|JPKBS|Kobishima
JP|JPKBT|Kobato
JP|JPKBU|Kubuki
JP|JPKCF|Kuchinofukuura
JP|JPKCH|Kawachi, Kumamoto
JP|JPKCZ|Kochi, JP
JP|JPKDA|Kishiwada
JP|JPKDI|Kodai
JP|JPKDJ|Kasedo
JP|JPKDK|Kodakashima
JP|JPKDM|Kodomari, Kumamoto
JP|JPKDO|Kadokura
JP|JPKDR|Katadomari
JP|JPKDW|Kadokawa
JP|JPKDX|Kita/Minamidaito
JP|JPKEB|Kebuki
JP|JPKEC|Kechi
JP|JPKEE|Kameike
JP|JPKEG|Kegoya
JP|JPKEJ|Keraji
JP|JPKEM|Keruma
JP|JPKER|Kakeroma
JP|JPKFU|Kohtsufukae
JP|JPKGA|Kakogawa
JP|JPKGB|Kuka
JP|JPKGC|Koguchi
JP|JPKGE|Kumage
JP|JPKGJ|Kigasajima
JP|JPKGM|Kagami
JP|JPKGO|Kumago
JP|JPKGR|Kamagari
JP|JPKGS|Kogushi, Yamaguchi
JP|JPKGT|Kaigata
JP|JPKGU|Kanegusuku
JP|JPKHJ|Kurimamaehama
JP|JPKHM|Ohama, Kagoshima
JP|JPKHR|Kihara
JP|JPKHS|Kurahashi
JP|JPKIA|Kiami
JP|JPKIB|Kibe
JP|JPKII|Kiire
JP|JPKIJ|Niigata
JP|JPKIK|Kikuma
JP|JPKIM|Kineshima
JP|JPKIN|Kinwan
JP|JPKIR|Kitaura, Ehime
JP|JPKIS|Kamaishi
JP|JPKIT|Kitaura, Miyazaki
JP|JPKIW|Kisawa
JP|JPKJA|Kohjima
JP|JPKJD|Kudadon
JP|JPKJG|Kaga, Shimane
JP|JPKJI|Kuji, Iwate
JP|JPKJJ|Koshima
JP|JPKJK|Kajiki
JP|JPKJM|Kameura, Kumamoto
JP|JPKJN|Kannonji
JP|JPKJO|Kinjo
JP|JPKJR|Kiriishi
JP|JPKJT|Kitaura, Akita
JP|JPKJU|Koura, Kagoshima
JP|JPKKA|Karakuma
JP|JPKKB|Kokubo
JP|JPKKE|Komukae
JP|JPKKJ|Kitakyushu
JP|JPKKK|Kushiku
JP|JPKKL|Kohzaki
JP|JPKKM|Katakami
JP|JPKKO|Komenotsu
JP|JPKKR|Kouri
JP|JPKKT|Kamikatetsu
JP|JPKKU|Kuji, Kagoshima
JP|JPKKW|Kanokawa
JP|JPKKX|Kikaishima
JP|JPKKZ|Kashikojima
JP|JPKMD|Komoda
JP|JPKME|Kamae
JP|JPKMF|Kaminofuruta
JP|JPKMH|Kumihama
JP|JPKMI|Miyazaki, Miyazaki
JP|JPKMJ|Kumamoto
JP|JPKMK|Kaminokae
JP|JPKMM|Kaminato
JP|JPKMN|Kominato
JP|JPKMO|Kamo
JP|JPKMR|Kameura, Tokushima
JP|JPKMS|Kumeshima
JP|JPKMT|Kimitsu
JP|JPKMU|Kamiura
JP|JPKMW|Kamikawaguchi
JP|JPKMX|Komatsu, Yamaguchi
JP|JPKMY|Kamiyakunagata
JP|JPKNA|Kuwana
JP|JPKNB|Konbukariishi
JP|JPKND|Kanda, Fukuoka
JP|JPKNE|Kinoe
JP|JPKNG|Kuniga
JP|JPKNH|Kunehama
JP|JPKNI|Konagai
JP|JPKNJ|Kisane
JP|JPKNK|Kinkasan
JP|JPKNM|Kanmon
JP|JPKNN|Kin
JP|JPKNO|Konoura
JP|JPKNR|Kohnoura
JP|JPKNS|Kunisaki
JP|JPKNT|Kinomoto
JP|JPKNU|Kinuura
JP|JPKNX|KinNakagusuku
JP|JPKNY|Koniya
JP|JPKNZ|Kanazawa
JP|JPKOB|Koza
JP|JPKOD|Kodomari, Aomori
JP|JPKOF|Konan
JP|JPKOG|Kogushi, Okayama
JP|JPKOH|Kohama
JP|JPKOI|Koike/Uwajima
JP|JPKOJ|Kagoshima
JP|JPKOK|Kokura
JP|JPKOM|Komatsushima
JP|JPKON|Konoshima
JP|JPKOO|Kohmen
JP|JPKOR|Koura, Kagawa
JP|JPKOS|Kose
JP|JPKOU|Kohzujima
JP|JPKOX|Kaminoseki
JP|JPKOY|Koyoh/Etajima
JP|JPKOZ|Kozuna
JP|JPKRA|Kannoura
JP|JPKRB|Karubi
JP|JPKRC|Kuramai
JP|JPKRD|Kuroda
JP|JPKRE|Kure, Hiroshima
JP|JPKRH|Kurihama
JP|JPKRI|Kurio
JP|JPKRJ|Kuroshima, Okinawa
JP|JPKRK|Karakizaki
JP|JPKRM|Kurokami
JP|JPKRN|Kuranotani
JP|JPKRR|Kujiragaura
JP|JPKRS|Kurushima
JP|JPKRT|Kiritappu
JP|JPKRU|Kurii
JP|JPKRX|Kuroi
JP|JPKRY|Kariya, Saga
JP|JPKSA|Kasaoka
JP|JPKSB|Kusubo
JP|JPKSC|Kashima, Saga
JP|JPKSD|Kasado
JP|JPKSE|Kamoise
JP|JPKSF|Kitsuki
JP|JPKSH|Kishiku
JP|JPKSK|Kurosaki
JP|JPKSM|Kashima, Ibaraki
JP|JPKSN|Kesennuma
JP|JPKSR|Kishira
JP|JPKSS|Kasasa, Kagoshima
JP|JPKST|Kisakata
JP|JPKSU|Katsumoto
JP|JPKSW|Kashiwa, Ehime
JP|JPKSX|Kosuki
JP|JPKSY|Kasasa, Yamaguchi
JP|JPKTA|Kitanada
JP|JPKTG|Kutsugata
JP|JPKTJ|Kotakarajima
JP|JPKTK|Kataku
JP|JPKTL|Kitakijima
JP|JPKTM|Karatomari
JP|JPKTN|Kitakami
JP|JPKTO|Kottoi
JP|JPKTR|Kitaura, Kagawa
JP|JPKTS|Katashima
JP|JPKTU|Kohtsuura
JP|JPKTX|Kita/Kitadaito
JP|JPKTZ|Kata
JP|JPKUC|Kuchinotsu
JP|JPKUD|Kudamatsu
JP|JPKUE|Kure, Kochi
JP|JPKUF|Kofu
JP|JPKUG|Kugui
JP|JPKUH|Kushiro
JP|JPKUR|Katsuura, Chiba
JP|JPKUT|Kute
JP|JPKUU|Kumanoe
JP|JPKUW|Kuwanoura
JP|JPKUX|Kuronohama
JP|JPKUZ|Kuzu
JP|JPKWA|Kawanazu
JP|JPKWC|Kawachi, Nagasaki
JP|JPKWI|Kawanoishi
JP|JPKWJ|Kawajiri, Hiroshima
JP|JPKWM|Kawashimo
JP|JPKWN|Kawanoe
JP|JPKWR|Kawajiri, Ibaraki
JP|JPKWS|Kawasaki
JP|JPKWT|Kawatana
JP|JPKWX|Kowa
JP|JPKWZ|Kashiwazaki
JP|JPKXK|Kusukawa
JP|JPKXS|Kasumi
JP|JPKYA|Kanoya
JP|JPKYK|Kanayaki
JP|JPKYM|Kuyama
JP|JPKYO|Koyoh/Kawajiri
JP|JPKYR|Isso
JP|JPKZE|Kozera
JP|JPKZH|Kazuhara
JP|JPKZI|Kijima
JP|JPKZJ|Kozai
JP|JPKZK|Kozukushi
JP|JPKZM|Kazume
JP|JPKZR|Kohjiro
JP|JPKZS|Kazusaminato
JP|JPKZU|Kisarazu
JP|JPMAB|Maruichibi
JP|JPMAD|Maedomari/Iheya
JP|JPMAG|Mategata
JP|JPMAI|Maizuru
JP|JPMAK|Makiyama
JP|JPMAM|Matama
JP|JPMAO|Matsuo
JP|JPMAR|Marugame
JP|JPMAS|Masaki
JP|JPMAT|Matsushima, Nagasaki
JP|JPMAU|Matsuura, Kagoshima
JP|JPMAW|Nishimaizuru
JP|JPMBE|Monbetsu/Abashiri
JP|JPMBR|Mebaruzaki
JP|JPMBT|Motobu
JP|JPMCD|Mochidoi
JP|JPMCH|Mochiishi
JP|JPMDJ|Masuda, Kagoshima
JP|JPMDR|Maedomari/Tarama
JP|JPMEG|Megi
JP|JPMEI|Meihama
JP|JPMEN|Mei
JP|JPMER|Maeura
JP|JPMET|Meitsu
JP|JPMGA|Matsugaura
JP|JPMGC|Maguchi
JP|JPMGM|Magome
JP|JPMGN|Mogine
JP|JPMGS|Megoshima
JP|JPMGU|Magusa
JP|JPMGY|Nagayama
JP|JPMHM|Maehama
JP|JPMHN|Mihowan
JP|JPMHR|Mihara
JP|JPMIH|Mihonoseki
JP|JPMII|Miike, Fukuoka
JP|JPMIJ|Miike, Tokyo
JP|JPMIK|Misaki, Kanagawa
JP|JPMIN|Minamata
JP|JPMIR|Miura/Mitsushima
JP|JPMIS|Misumi, Kumamoto
JP|JPMIT|Mitaka, Hiroshima
JP|JPMIY|Miyazu
JP|JPMIZ|Mizushima
JP|JPMJR|Mitajiri
JP|JPMKA|Mukata
JP|JPMKG|Makigawa
JP|JPMKI|Misaki, Kochi
JP|JPMKJ|Mikisato
JP|JPMKK|Makurazaki
JP|JPMKM|Mikame
JP|JPMKR|Mikurajima
JP|JPMKS|Mitsukoshima
JP|JPMKU|Mukunoura
JP|JPMKW|Mikawa
JP|JPMKX|Mishima, Kawanoe
JP|JPMMA|Maenohama
JP|JPMMD|Minamidaito
JP|JPMMI|Misumi, Shimane
JP|JPMMM|Mageshimamisaki
JP|JPMMT|Mimitsu
JP|JPMMY|Miyakojima
JP|JPMNA|Manazuru
JP|JPMNE|Mine
JP|JPMNG|Matsunaga
JP|JPMNJ|Minna/Motobu
JP|JPMNM|Minami
JP|JPMNN|Minna/Tarama
JP|JPMNO|Miyanoura/Kamiyaku
JP|JPMNR|Miyanoura, Nagasaki
JP|JPMNT|Minato, Hyogo
JP|JPMNY|Minmaya
JP|JPMOG|Mogi
JP|JPMOJ|Moji/Kitakyushu
JP|JPMOM|Morodomi
JP|JPMOO|Morie
JP|JPMOR|Mori
JP|JPMOT|Motomachi
JP|JPMOU|Motoura/Toshima
JP|JPMOX|Monoi
JP|JPMQT|Mito, Kagawa
JP|JPMRA|Matsushima, Miyagi
JP|JPMRE|Mure
JP|JPMRG|Moriage
JP|JPMRH|Morinohama
JP|JPMRJ|Murotomisaki
JP|JPMRK|Morakui
JP|JPMRM|Muromoto
JP|JPMRO|Murokita
JP|JPMRS|Murotsu, Hyogo
JP|JPMRT|Murotsu, Yamaguchi
JP|JPMRU|Maruo
JP|JPMRZ|Morozaki
JP|JPMSA|Matsusaka
JP|JPMSD|Masuda, Shimane
JP|JPMSH|Musashi
JP|JPMSI|MieShikimi
JP|JPMSK|Mashike
JP|JPMSO|Misho
JP|JPMSR|Mishiro
JP|JPMSS|Matsushima, Okayama
JP|JPMST|Misato
JP|JPMSX|Misaki, Ehime
JP|JPMTC|Mitachi
JP|JPMTE|Matsue
JP|JPMTH|Mitsuhama
JP|JPMTI|Mitarai
JP|JPMTK|Mitsukue
JP|JPMTM|Matsumae
JP|JPMTO|Motoura/Azuma
JP|JPMTR|Mutsure
JP|JPMTS|Matsuura, Nagasaki
JP|JPMTU|Matsuura, Oita
JP|JPMTY|Matoya
JP|JPMTZ|Matsuzaki
JP|JPMUG|Mugi
JP|JPMUK|Mukaishima
JP|JPMUR|Muroran
JP|JPMUT|Mutsuogawara
JP|JPMUX|Murotsu, Kochi
JP|JPMUY|Miyanoura, Kagawa
JP|JPMWA|Maruiwa
JP|JPMWR|Mawari
JP|JPMXT|Mita
JP|JPMYA|Muya
JP|JPMYG|Miyagahama
JP|JPMYI|Miyagi
JP|JPMYJ|Matsuyama
JP|JPMYK|Miyako, Iwate
JP|JPMYN|Miyanoura/Azuma
JP|JPMYT|Miyoshi, Tokushima
JP|JPMYU|Miyaura
JP|JPMYX|Muta, Nagasaki
JP|JPMZK|Miyazaki, Ehime
JP|JPMZM|Murozumi
JP|JPMZR|Motozaru
JP|JPMZS|Mizusaki
JP|JPNAA|Nagaura, Nagasaki
JP|JPNAB|Nagara
JP|JPNAD|Nadahama
JP|JPNAG|Nagahama, Shimane
JP|JPNAH|Naha, Okinawa
JP|JPNAI|Narashino
JP|JPNAK|Nakagusuku
JP|JPNAM|Nama
JP|JPNAN|Nakanoseki
JP|JPNAO|Naoetsu
JP|JPNAR|Naarai
JP|JPNAS|Naoshima
JP|JPNAT|Nakatsu
JP|JPNAY|Nagayo
JP|JPNAZ|Naze
JP|JPNBS|Nobeokashinko
JP|JPNBU|Nobu/Mitsushima
JP|JPNDI|Nishi/Minamidaito
JP|JPNDY|Nadayama
JP|JPNEJ|Nejime
JP|JPNEM|Nemuro
JP|JPNEO|Neo
JP|JPNEX|Nagae, Ehime
JP|JPNEZ|Nezugaseki
JP|JPNGA|Nagareyama, Chiba
JP|JPNGD|Nagouda
JP|JPNGE|Nagae, Shimane
JP|JPNGG|Nagame
JP|JPNGH|Nagahama, Ehime
JP|JPNGI|Neghishi/Yokohama
JP|JPNGM|Nagimi
JP|JPNGN|Naigainoura
JP|JPNGO|Nagoya, Aichi
JP|JPNGR|Nagaura/Yokosuka
JP|JPNGS|Nagasaki
JP|JPNGU|Nagasu, Kumamoto
JP|JPNGY|Nagaokakyo
JP|JPNHA|Nakahama, Hiroshima
JP|JPNHI|Nahari
JP|JPNHJ|Noheji
JP|JPNHM|Nagahama, Shiga
JP|JPNHN|Nagasakinohana
JP|JPNHR|Nishihara
JP|JPNIA|Nita
JP|JPNIC|Nichinan
JP|JPNID|Nishi/Kitadaito
JP|JPNIH|Niigatahigashi
JP|JPNIJ|Niijima
JP|JPNIK|Nikaho
JP|JPNIM|Nima
JP|JPNIN|Niigatanishi
JP|JPNIO|Nio
JP|JPNIS|Nishinaka
JP|JPNIT|Namikata
JP|JPNIX|Nii
JP|JPNJM|Nakajima
JP|JPNJR|Nojiri
JP|JPNKD|Nakada
JP|JPNKH|Nakahama, Tottori
JP|JPNKJ|Nakahama, Kyoto
JP|JPNKK|Nakakoshiki
JP|JPNKL|Nakama, Kagoshima
JP|JPNKM|Nakama, Okinawa
JP|JPNKN|Nakanoura
JP|JPNKO|Nanko
JP|JPNKR|Nakiri
JP|JPNKS|Nakanoshima
JP|JPNKT|Nakata, Hiroshima
JP|JPNKX|Nakanosaku
JP|JPNKY|Nakayama
JP|JPNKZ|Nakashima
JP|JPNMA|Nagahama, Kagoshima
JP|JPNMC|Nakamichi
JP|JPNMI|Nomi
JP|JPNMK|Nomaike
JP|JPNMT|Nakaminato
JP|JPNNH|Nunohama
JP|JPNNK|Nenokuchi
JP|JPNNO|Nanao
JP|JPNNT|Nanatsugama
JP|JPNOA|Nago
JP|JPNOB|Nobeoka
JP|JPNOH|Nohara
JP|JPNOJ|Onojo
JP|JPNOM|Nomizaki
JP|JPNON|Nonohama
JP|JPNOU|Noh
JP|JPNQH|Noho
JP|JPNRO|Narao
JP|JPNRS|Narushima
JP|JPNRU|Naruto
JP|JPNSA|Nagashima
JP|JPNSB|Nishibe
JP|JPNSH|Nishishioya
JP|JPNSI|Nishiesan
JP|JPNSK|Nishiki
JP|JPNSM|Nishimura
JP|JPNSR|Noshiro
JP|JPNST|Nishikata
JP|JPNSU|Nagasu, Oita
JP|JPNSX|Nasa
JP|JPNTX|Nakata, Kumamoto
JP|JPNTY|Nanatsuyama
JP|JPNUM|Numazu
JP|JPNUR|Nishiura
JP|JPNWA|Nyugawa
JP|JPNXG|Nigishima
JP|JPNYA|Nishinomiya
JP|JPNYK|Nyukou
JP|JPNYZ|Nyuzu
JP|JPOAA|Okada
JP|JPOAD|Onoaida
JP|JPOAR|Oarai
JP|JPOAT|Ogatsu
JP|JPOAX|Oma
JP|JPOBA|Obama, Mie
JP|JPOBB|Obama, Nagasaki
JP|JPOBE|Obe, Ehime
JP|JPOBM|Obama, Fukui
JP|JPOBS|Ohbishima
JP|JPOBX|Ohbe, Kagawa
JP|JPOCH|Okunouchi
JP|JPODA|Odahigashi
JP|JPODM|Odomari
JP|JPODN|Ohdana
JP|JPODO|Odoh
JP|JPODS|Odeshima
JP|JPOFK|Ohfunakoshi
JP|JPOFR|Ohfukaura
JP|JPOFT|Ohfunato
JP|JPOGA|Ogasawara
JP|JPOGC|Ongachi
JP|JPOGE|Ohge
JP|JPOGF|Ogifushi
JP|JPOGH|Oginohama
JP|JPOGI|Ogi, Niigata
JP|JPOGK|Ogi, Kagawa
JP|JPOGM|Ogomori
JP|JPOGS|Ohgishima
JP|JPOGU|Ohgushi
JP|JPOHA|Ohama, Kagawa
JP|JPOHM|Ohama, Ehime
JP|JPOHO|Ohi
JP|JPOHT|Ohata
JP|JPOIG|Ohigawa
JP|JPOII|Ogi, Ishikawa
JP|JPOIM|Ohshima, Tokyo
JP|JPOIS|Oiso
JP|JPOIT|Oita
JP|JPOIU|Okiura, Hiroshima
JP|JPOJI|Ojika
JP|JPOJM|Omosu
JP|JPOJO|Osako
JP|JPOKB|Okubo, Tokyo
JP|JPOKC|Okitsu, Chiba
JP|JPOKG|Okogi
JP|JPOKH|Ohkawara
JP|JPOKI|Oki
JP|JPOKJ|Okayama
JP|JPOKK|Okinokojima
JP|JPOKM|Okamoto
JP|JPOKN|Okinajima
JP|JPOKR|Ohbukura/Uwajima
JP|JPOKS|Okiuranishi
JP|JPOKT|Okitsu, Shizuoka
JP|JPOKU|Oku
JP|JPOKW|Okawa, Wakayama
JP|JPOKX|Okiura, Yamaguchi
JP|JPOMA|Aomi
JP|JPOMC|Omachi
JP|JPOMD|Omodaka
JP|JPOMH|Omotehama
JP|JPOMI|Omi, JP OMI
JP|JPOMJ|Omura
JP|JPOMN|Omon
JP|JPOMO|Omoto
JP|JPOMR|Okamura
JP|JPOMS|Omishima
JP|JPOMT|Ominato
JP|JPOMU|Omuta
JP|JPOMW|Omonawa
JP|JPOMX|Ohama, Tottori
JP|JPOMY|Omiyaji
JP|JPOMZ|Omaezaki
JP|JPONA|Onahama
JP|JPOND|Onoda
JP|JPONE|Ohnejime
JP|JPONG|Onagawa
JP|JPONI|Onishi
JP|JPONJ|Oniike
JP|JPONK|Oniki
JP|JPONO|Onomichi
JP|JPONS|Ohnishi/Ohsaki
JP|JPONW|Oniwaki
JP|JPONX|OnomichiItozaki
JP|JPOOA|Oura, Saga
JP|JPOOB|Obatake
JP|JPOOC|Ochiyo
JP|JPOOG|Ohgaki
JP|JPOOH|Ohama, Okayama
JP|JPOOJ|Okubo, Kagoshima
JP|JPOOM|Ohshima, Kagawa
JP|JPOON|Ohnoh
JP|JPOOO|Ozu
JP|JPOOR|Oura/Kasaoka
JP|JPOOW|Okawa, Nagasaki
JP|JPOPA|Oppama
JP|JPORA|Ohra
JP|JPORG|Origami
JP|JPORN|Orino
JP|JPORR|Oura/Uchinoura
JP|JPORX|Oura/Marugame
JP|JPOSA|Osaka
JP|JPOSD|Oshidomari
JP|JPOSE|Osoe
JP|JPOSG|Ogi
JP|JPOSH|Ohshima, Wakayama
JP|JPOSI|Ohshima, Ehime
JP|JPOSJ|Otsu, Ibaraki
JP|JPOSK|Osaki, Miyagi
JP|JPOSL|Oshima, Yamaguchi
JP|JPOSM|Oshima, Nagasaki
JP|JPOSN|Osaki/Mitsushima
JP|JPOSO|Ohshima, Miyazaki
JP|JPOSR|Ohgasari
JP|JPOSS|Ohshima, Fukuoka
JP|JPOST|Osetoyanagi
JP|JPOSU|Osuki
JP|JPOSX|Osaki, Kagoshima
JP|JPOTA|Otao
JP|JPOTJ|Otsuchi
JP|JPOTK|Otake
JP|JPOTM|Otomi
JP|JPOTO|Osato
JP|JPOTR|Otaru
JP|JPOTU|Otsu, Shiga
JP|JPOTW|Otawa
JP|JPOUA|Oura/Ariake
JP|JPOUK|Osaka, Tottori
JP|JPOUM|Omu
JP|JPOUR|Oura/Kamitsushima
JP|JPOUS|Ohse
JP|JPOWA|Owase
JP|JPOYA|Ojoya
JP|JPOYB|Oyabu
JP|JPOYM|Ohyama/Mitsushima
JP|JPOZJ|Ohzuku
JP|JPOZU|Ozuku
JP|JPOZX|Ozaki
JP|JPQSG|Saga, Saga
JP|JPRAU|Rausu
JP|JPRBN|Noboribetsu
JP|JPRHK|Reihoku
JP|JPRKO|Rokko Island
JP|JPRMI|Rumoi
JP|JPRND|Ronden
JP|JPRYG|Ryugamizu
JP|JPRYO|Ryotsu
JP|JPRYS|Ryohshida
JP|JPSAB|Saba, JP
JP|JPSAC|Sai, Shimane
JP|JPSAD|Saidoh
JP|JPSAE|Saiki
JP|JPSAG|Saganoseki
JP|JPSAI|Saigo, Shimane
JP|JPSAJ|Saijo
JP|JPSAK|Sakai
JP|JPSAM|Samani
JP|JPSAN|Sanbonmatsu
JP|JPSAO|Sato
JP|JPSAR|Shikaura
JP|JPSAS|Sasago
JP|JPSAT|Sakate
JP|JPSAU|Sakitsu
JP|JPSAW|Sagawa
JP|JPSAZ|Saza
JP|JPSBH|Shibetsu
JP|JPSBK|Sakaisenboku
JP|JPSBS|Shibushi
JP|JPSBU|Shibaura
JP|JPSBY|Shibayama
JP|JPSCH|Shichirinagahama
JP|JPSCR|Shichirui
JP|JPSDA|Shimoda, Nagasaki
JP|JPSDJ|Sendai, Miyagi
JP|JPSDK|Shitooke
JP|JPSDS|Sendaishinko
JP|JPSDU|Sodegaura
JP|JPSDZ|Saidaiji
JP|JPSEB|Seibu
JP|JPSEG|Seigaura
JP|JPSEI|Seki
JP|JPSEK|Sekinehama
JP|JPSEN|Satsumasendai
JP|JPSEQ|Se/Izuhara
JP|JPSES|Sesoko
JP|JPSET|Seto
JP|JPSEZ|Sezaki
JP|JPSGA|Saga, Kochi
JP|JPSGE|Suge
JP|JPSGI|Shigetomi
JP|JPSGJ|Sagi
JP|JPSGM|Sendaishiogama
JP|JPSGR|Sagara
JP|JPSGT|Shiogatani
JP|JPSGU|Saigo, Nagasaki
JP|JPSGW|Segawa
JP|JPSGX|Sonogi
JP|JPSHG|Shinagawa, Tokyo
JP|JPSHH|Shirahama, Kagoshima
JP|JPSHJ|Shinko
JP|JPSHK|Shinkiba
JP|JPSHN|Shingu
JP|JPSHR|Shari
JP|JPSHS|Shimonoseki
JP|JPSHU|Shushi
JP|JPSHZ|Shimazuya
JP|JPSIA|Shimoda, Kumamoto
JP|JPSID|Shido
JP|JPSIG|Shigei
JP|JPSIH|Shirahama, Okinawa
JP|JPSIK|Shikamachi
JP|JPSIM|Shimama
JP|JPSIN|Shiinoki
JP|JPSIO|Shioya, Ishikawa
JP|JPSIR|Shirahama, Nagasaki
JP|JPSIS|Shishikui
JP|JPSIT|Shitanoura
JP|JPSJA|Sai, Aomori
JP|JPSJI|Shishijima, Kagawa
JP|JPSJM|Shishijima, Kagoshima
JP|JPSJR|Shiroko
JP|JPSKB|Shibukawa, JP SKB
JP|JPSKD|Sakaide
JP|JPSKH|Sakihama
JP|JPSKK|Sakaki
JP|JPSKM|Shikama
JP|JPSKN|Shikinejima
JP|JPSKO|Sakoshi
JP|JPSKR|Sakuraikako
JP|JPSKT|Sakata
JP|JPSKU|Shiraku
JP|JPSKW|Shinkawa, Aichi
JP|JPSKY|Sekiya
JP|JPSKZ|Shikokuchuo
JP|JPSMA|Souma
JP|JPSMB|Shimabara
JP|JPSMD|Shimoda, Shizuoka
JP|JPSME|Same
JP|JPSMH|Shimohisage
JP|JPSMI|Sumie
JP|JPSMJ|Shinmoji
JP|JPSMM|Shimamaki
JP|JPSMN|Sakaiminato
JP|JPSMO|Shimoda, Kochi
JP|JPSMR|Shimodomari/Mikame
JP|JPSMT|Shimotsu
JP|JPSMU|Sakimui
JP|JPSMY|Sumiyoshi
JP|JPSMZ|Shimizu
JP|JPSNA|Sonai/Yonaguni
JP|JPSNE|Sone
JP|JPSNI|Sonai/Taketomi
JP|JPSNJ|Shinojima
JP|JPSNK|Shinkawa, Kagoshima
JP|JPSNM|Sanami
JP|JPSNN|Shonan
JP|JPSNO|Shitanoe
JP|JPSNR|Shukunoura
JP|JPSNU|Shimanoura
JP|JPSNW|Shinokawa
JP|JPSNX|Sanagi
JP|JPSNZ|Shinzaike
JP|JPSOG|Sogo
JP|JPSOH|Shiohama
JP|JPSOO|Shimonokae
JP|JPSOR|Sonoura
JP|JPSOT|Sotodomari/Nishiumi
JP|JPSOY|Soya
JP|JPSOZ|Sozu
JP|JPSRA|Shiraki
JP|JPSRH|Shirahama, Kagawa
JP|JPSRJ|Shiro
JP|JPSRK|Shirosaki
JP|JPSRO|Shiraoi
JP|JPSRS|Shirose
JP|JPSRT|Shirakata
JP|JPSRX|Shirahama, Chiba
JP|JPSRZ|Sakurajima
JP|JPSSA|Shimotsuura
JP|JPSSB|Sasebo
JP|JPSSE|Sasue
JP|JPSSH|Shishiboe
JP|JPSSI|Sashiki
JP|JPSSJ|Shisakajima
JP|JPSSK|Saizaki
JP|JPSSM|Shishimi
JP|JPSSN|Sasuna
JP|JPSSS|Saikai
JP|JPSSU|Sensyu
JP|JPSSZ|Shimada
JP|JPSTA|Sata
JP|JPSTB|Shitaba
JP|JPSTD|Setoda
JP|JPSTE|Satoura
JP|JPSTI|Shimotsui
JP|JPSTJ|Shikata
JP|JPSTN|Setana
JP|JPSTO|Sakito
JP|JPSTR|Shirotori
JP|JPSTT|Seto, Kagoshima
JP|JPSTU|Suttsu
JP|JPSTW|Satsukawawan
JP|JPSTZ|Saitozaki
JP|JPSUE|Sunoe
JP|JPSUG|Suga
JP|JPSUH|Sumoto, Hyogo
JP|JPSUK|Sukumowan
JP|JPSUM|Suminoe
JP|JPSUR|Sugeura
JP|JPSUS|Susa
JP|JPSUT|Sumoto, Kumamoto
JP|JPSUU|Sugawa
JP|JPSUW|Suwa
JP|JPSUZ|Susaki
JP|JPSWA|Shimokawaguchi
JP|JPSXM|Sunami
JP|JPSXT|Seto, Kagawa
JP|JPSXZ|Nakanoto
JP|JPSYA|Shioya, Okinawa
JP|JPSYD|Sanyo Onoda Yamaguchi
JP|JPSYG|Shioyagamoto
JP|JPSYM|Sonoyama
JP|JPSYO|Shoura
JP|JPSYZ|Shiriyazaki
JP|JPSZG|Shizugawa
JP|JPSZI|Shinjima
JP|JPSZK|Senzaki
JP|JPSZU|Shizuura
JP|JPTAA|Takamijima
JP|JPTAB|Tabugawa
JP|JPTAC|Tachiyama
JP|JPTAD|Tadotsu
JP|JPTAE|Tanabe
JP|JPTAG|Tagi
JP|JPTAH|Takahama, Ehime
JP|JPTAJ|Tajiri
JP|JPTAK|Takamatsu
JP|JPTAL|Tainouchi
JP|JPTAM|Tamano
JP|JPTAN|Tanagawa
JP|JPTAO|Tago
JP|JPTAQ|Taira
JP|JPTAR|Tahara
JP|JPTAS|Takeshiki
JP|JPTAT|Tatsugo
JP|JPTAW|Tannowa
JP|JPTAZ|Tai
JP|JPTBN|Tachibana
JP|JPTBO|Tobo
JP|JPTBR|Tabira
JP|JPTBS|Awajikoryunotsubasa
JP|JPTBT|Tobata/Kitakyushu
JP|JPTBU|Tabu
JP|JPTCC|Tokuchi
JP|JPTCH|Tsuchiura
JP|JPTDA|Tohda
JP|JPTDJ|Takedatsu
JP|JPTDN|Tadanoumi
JP|JPTDT|Tairadate
JP|JPTEA|Takena
JP|JPTEE|Take
JP|JPTEI|Tei
JP|JPTEK|Tekutsuku
JP|JPTER|Teuri
JP|JPTET|Tateishi, Ehime
JP|JPTEU|Teuchi
JP|JPTGC|Toguchi
JP|JPTGO|Tagonoura
JP|JPTHM|Tanohama
JP|JPTHR|Takehara
JP|JPTHS|Toyohashi
JP|JPTIA|Taisha
JP|JPTIN|Tainoura
JP|JPTIS|Teishi
JP|JPTJI|Takarajima
JP|JPTJJ|Tomamae
JP|JPTJK|Takashima/Masuda
JP|JPTJM|Tojima
JP|JPTJO|Toshima, Hyogo
JP|JPTJR|Tajiri, Tottori
JP|JPTJS|Tokashiki
JP|JPTKA|Tokai
JP|JPTKC|Takanokuchi
JP|JPTKD|Takada
JP|JPTKE|Takeno
JP|JPTKG|Takasu, Kagoshima
JP|JPTKH|Takahama/Amakusa
JP|JPTKI|Taki
JP|JPTKJ|Tokujin
JP|JPTKK|Takaoka
JP|JPTKM|Takuma
JP|JPTKO|Tokonami
JP|JPTKR|Tokoro
JP|JPTKS|Tokushima
JP|JPTKT|Taketoyo
JP|JPTKU|Takuno
JP|JPTKW|Tainokawa
JP|JPTKY|Tokuyama
JP|JPTKZ|Takezaki
JP|JPTMA|Tomari/Shiribeshi
JP|JPTME|Tomie
JP|JPTMI|Tsukumi
JP|JPTMJ|Takami
JP|JPTMK|Tomakomai
JP|JPTMM|Tomiku
JP|JPTMN|Tamanoura
JP|JPTMO|Tomioka, Kumamoto
JP|JPTMR|Tomari, Okinawa
JP|JPTMS|Tamatsu, Ehime
JP|JPTMT|Tamatsu, Okayama
JP|JPTMU|Tomitsu
JP|JPTMZ|Tarumizu
JP|JPTNA|Tsuna
JP|JPTNB|Takanabe
JP|JPTND|Tonda
JP|JPTNH|Tonoshohigash
JP|JPTNI|Tsuneishi
JP|JPTNK|Tanasoko
JP|JPTNO|Tonosho
JP|JPTNR|Tanoura, Kumamoto
JP|JPTNS|Tsunoshima
JP|JPTNU|Tanoura/Kitakyushu
JP|JPTNW|Tanowaki
JP|JPTNY|Taniyama
JP|JPTOA|Toyo
JP|JPTOB|Toba
JP|JPTOC|Togane
JP|JPTOD|Todohokke
JP|JPTOG|Togi
JP|JPTOI|Toi
JP|JPTOJ|Toga
JP|JPTOK|Tokachi
JP|JPTOM|Tomioka, Tokushima
JP|JPTON|Tonoura
JP|JPTOS|Toyamashinko
JP|JPTOT|Totoro
JP|JPTOU|Touyo
JP|JPTOX|Toshima/Tokyo
JP|JPTOY|Toyama
JP|JPTRC|Tsuruuchi
JP|JPTRD|Teradomari
JP|JPTRG|Tsuruga
JP|JPTRH|Tarugahama
JP|JPTRO|Tororo
JP|JPTRR|Tomariura
JP|JPTRU|Tsurumi, Okayama
JP|JPTRZ|Terazu/Yatsuka
JP|JPTSG|Takasago
JP|JPTSH|Tsushi
JP|JPTSI|Teshima
JP|JPTSK|Tsurusaki
JP|JPTSM|Takashima/Nishisonogi
JP|JPTSO|Teshio
JP|JPTSS|Tasumi
JP|JPTST|Tsutsu
JP|JPTSU|Tsu
JP|JPTSX|Takeshima
JP|JPTSZ|Tosashimizu
JP|JPTTH|Taketomihigashi
JP|JPTTJ|Tottori
JP|JPTTK|Tsuzuki Ku
JP|JPTTM|Tsutsumi
JP|JPTTS|Tateishi, Kagawa
JP|JPTTU|Tokitsu
JP|JPTTY|Tateyama
JP|JPTUB|Tsubame
JP|JPTUD|Tsuda
JP|JPTUI|Tsui
JP|JPTUR|Tanoura, Ehime
JP|JPTUS|Toyoshige
JP|JPTUU|Tsukumo
JP|JPTUZ|Tsuzu Yamaguchi
JP|JPTWA|Tsukinokawa
JP|JPTXD|Tokuyamakudamatsu
JP|JPTXK|Takasu, Fukui
JP|JPTXN|Tokoname
JP|JPTYA|Toyota
JP|JPTYH|Toyohama, Kagawa
JP|JPTYJ|Toyohama, Aichi
JP|JPTYN|Tsuiyama
JP|JPTYO|Tokyo
JP|JPTYP|Tsuyoshi
JP|JPTYR|Toyoura
JP|JPTYU|Tayui
JP|JPTZA|Taiza
JP|JPTZU|Terazu/Matsue
JP|JPUAO|Urago
JP|JPUBJ|Ube
JP|JPUBK|Ushibuka
JP|JPUBY|Ubuyu
JP|JPUCH|Uchiumi
JP|JPUCN|Uchinomi
JP|JPUCR|Uchiura, Ishikawa
JP|JPUCU|Uchiura, Fukui
JP|JPUDD|Udo
JP|JPUDO|Udono
JP|JPUEC|Uechi
JP|JPUGA|Uga
JP|JPUGU|Ugusu
JP|JPUHH|Uchihana
JP|JPUJI|Ujina
JP|JPUJY|Ujiyamada
JP|JPUKA|Usuka
JP|JPUKB|Kobe
JP|JPUKI|Ukui
JP|JPUKJ|Ukejima
JP|JPUKN|Uken
JP|JPUKT|Ukitsu
JP|JPUMG|Umagoe
JP|JPUNM|Uranomae
JP|JPUNO|Uno
JP|JPUNS|Unoshima
JP|JPUNT|Unten
JP|JPUNU|Uchinourahetsuka
JP|JPUOM|Uomi
JP|JPUOU|Uozu, Shimane
JP|JPUOZ|Uozu, Toyama
JP|JPURA|Ura
JP|JPURG|Uraga
JP|JPURH|Urahara
JP|JPURK|Urakawa
JP|JPURM|Uragami
JP|JPURR|Urashiro
JP|JPURS|Urasoko
JP|JPURU|Furumi
JP|JPUSA|Usa/Tosa
JP|JPUSG|Ushigakubijima
JP|JPUSH|Ushimado
JP|JPUSI|Ushine
JP|JPUSJ|Usujiri
JP|JPUSK|Usuki
JP|JPUSN|Usuno
JP|JPUST|Ushitsu
JP|JPUSU|Usunoura
JP|JPUTM|Utsumi, Aichi
JP|JPUTS|Utsumi, Hiroshima
JP|JPUTZ|Utazu
JP|JPUUN|Unnan
JP|JPUUR|Uchinoura
JP|JPUWA|Uwajima
JP|JPUZK|Uzuki
JP|JPWAD|Wadomari
JP|JPWAI|Waita
JP|JPWAK|Wakayama
JP|JPWAM|Wakamatsu/Kitakyushu
JP|JPWAN|Wan
JP|JPWAT|Watanoha
JP|JPWDA|Wada, JP
JP|JPWJM|Wajima
JP|JPWKI|Wakimisaki
JP|JPWKJ|Wakkanai
JP|JPWKR|Wakura
JP|JPWKT|Wakatsu
JP|JPWKW|Wakinosawa
JP|JPWKZ|Wakizaki
JP|JPWMT|Wakimoto
JP|JPWNA|Wano
JP|JPWNI|Waniura
JP|JPWSB|Washibeyanoura
JP|JPWTU|Wakamatsu, Nagasaki
JP|JPXCA|Niikappu
JP|JPYAA|Yanagi
JP|JPYAD|Yamada, Iwate
JP|JPYAG|Yagi, Hyogo
JP|JPYAM|Yamagawa
JP|JPYAN|Yanai
JP|JPYAS|Yasumiya
JP|JPYAT|Yatsushiro
JP|JPYBK|Yobuko
JP|JPYBT|Yubetsu
JP|JPYCH|Yachiyo
JP|JPYDA|Yoshida, Aichi
JP|JPYDM|Yudomari
JP|JPYGE|Yuge
JP|JPYGH|Yamaguchihigashi
JP|JPYGI|Yagi, Iwate
JP|JPYGR|Yagishiri
JP|JPYHA|Yoshiura/Yunotsu
JP|JPYHI|Yoshiumi
JP|JPYIC|Yoichi
JP|JPYKK|Yokkaichi
JP|JPYKS|Yokoshima/Kurahashi
JP|JPYKT|Yokota, Hiroshima
JP|JPYKU|Yakuzu
JP|JPYMA|Yasurahama
JP|JPYMC|Yumachi
JP|JPYMD|Yamada, Okayama
JP|JPYMG|Yamaguchi
JP|JPYMN|Yamanoura
JP|JPYMT|Yamatani
JP|JPYMU|Yumugi
JP|JPYNE|Yaene
JP|JPYNI|Yani
JP|JPYNM|Yunomochiki
JP|JPYNN|Yanma
JP|JPYNT|Yunotsu
JP|JPYNZ|Yonouzu
JP|JPYOC|Yoichigaura
JP|JPYOG|Yonegura
JP|JPYOK|Yokohama
JP|JPYOR|Yoro, JP
JP|JPYOS|Yokosuka
JP|JPYOT|Yotsukura
JP|JPYOU|Youra
JP|JPYQD|Yamada
JP|JPYRA|Yura, Hyogo
JP|JPYRG|Yurigahama
JP|JPYRO|Yoro, JP YRO
JP|JPYSD|Yoshida, Ehime
JP|JPYSG|Yasugi
JP|JPYSH|Yuasahiro
JP|JPYSM|Yoshima
JP|JPYSN|Yoshinozaki
JP|JPYSR|Yoshiura/Misumi
JP|JPYSS|Yoshiase
JP|JPYSU|Yoshiura
JP|JPYSZ|Yoshizu
JP|JPYTI|Yutai
JP|JPYUA|Yura, Yamaguchi
JP|JPYUJ|Yura, Yamagata
JP|JPYUK|Yuki
JP|JPYUR|Yura, Wakayama
JP|JPYUS|Yusu
JP|JPYUU|Yuu
JP|JPYWH|Yawatahama
JP|JPYWN|Yuwan
JP|JPYWT|Yawata/Kitakyushu
JP|JPYYA|Awano
JP|JPYZU|Yaizu
JP|JPZKA|Iizuka
JP|JPZMM|Zamami
KE|KEKIL|Kilindini
KE|KEKIS|Kisumu
KE|KELAU|Lamu
KE|KEMBA|Mombasa
KE|KEMYD|Malindi
KE|KESIA|Siaya
KE|KESMN|Shimoni
KH|KHCHE|Cheko
KH|KHKKO|Kas Kong
KH|KHKOS|Kampong Saom
KH|KHPNH|Phnom Penh
KH|KHTKH|Ta Khmau
KI|KIBIR|Birnie Island
KI|KIEBI|Enderbury Island
KI|KIFIS|Fanning Islands
KI|KIHUL|Hull Island
KI|KIMCK|Mckean Island
KI|KINIK|Nikumaroro
KI|KIPHO|Phoenix Islands
KI|KISYI|Sydney Island
KI|KITRW|Tarawa
KI|KIWNI|Washington Islands
KM|KMAJN|Anjouan Apt
KM|KMFOU|Foumboni, Moheli
KM|KMMUT|Mutsamudu, Anjouan
KM|KMYVA|Moroni
KN|KNBAS|Basseterre, Saint Kitts
KN|KNCHA|Charlestown, KN
KN|KNNEV|Nevis
KP|KPCHO|Chongjin
KP|KPGEN|Gensan
KP|KPHAE|Haeju
KP|KPHGM|Hungnam
KP|KPNAM|Nampo
KP|KPODA|Odaejin
KP|KPRIW|Riwon
KP|KPRJN|Rajin (Najin)
KP|KPSAM|Samcha do
KP|KPSGN|Songnim
KP|KPSIN|Sinpo
KP|KPSON|Songjin
KP|KPTCH|Tanchon
KP|KPWON|Wonsan
KR|KRANJ|Anjeong
KR|KRAWL|Aewol
KR|KRBIN|Biin
KR|KRBJG|Busanjin-Gu
KR|KRBNP|Busan New Port
KR|KRBOR|Boryeong
KR|KRBUK|Bupyong/Incheon
KR|KRCGY|Chungyang
KR|KRCHA|Jeju
KR|KRCHF|Jinhae
KR|KRCHG|Janghang/Seocheon-gun
KR|KRCJA|Chuja
KR|KRDBL|Daebul/Yeongam-gun
KR|KRDCN|Daecheon
KR|KRDDO|Dokdo
KR|KRDHS|Daeheuksando
KR|KRGDO|Galdoo
KR|KRGGH|Gageohyangri
KR|KRGGU|Ganggu
KR|KRGIN|Gyeongin
KR|KRGMD|Geomundo
KR|KRGRP|Guryongpo
KR|KRHAR|Haryana
KR|KRHAS|Hosan
KR|KRHDO|Hongdo
KR|KRHHP|Hwahungpo
KR|KRHLM|Hallim
KR|KRHPO|Hupo
KR|KRHSN|Hwasun
KR|KRINC|Incheon
KR|KRJHA|Junghwa
KR|KRJMJ|Jumunjin
KR|KRKAN|Gwangyang
KR|KRKCN|Gamcheon/Busan
KR|KRKDO|Kukdo
KR|KRKHN|Gohyeon/Geoje
KR|KRKJE|Geoje
KR|KRKPO|Pohang
KR|KRKUV|Gunsan
KR|KRKWA|Kwangyang
KR|KRMAS|Masan
KR|KRMIP|Mipo/Ulsan
KR|KRMOK|Mokpo
KR|KRMUK|Mukho/Donghae
KR|KRNDS|Nokdongsin
KR|KRNRD|Narodo
KR|KROKK|Okgye/Gangneung
KR|KROKP|Okpo/Geoje
KR|KRONS|Onsan/Ulsan
KR|KRPTK|Pyeongtaek
KR|KRPUS|Busan
KR|KRSBU|South Busan
KR|KRSCP|Samcheonpo/Sacheon
KR|KRSEL|Seoul
KR|KRSGG|Songgong
KR|KRSHG|Sinhang/Pohang
KR|KRSHO|Sokcho
KR|KRSMA|Shinma
KR|KRSPO|Seogwipo
KR|KRSSP|Seongsan-po
KR|KRSUK|Samcheok
KR|KRSUO|Suwon
KR|KRSWD|Sangwangdeungdo
KR|KRTAN|Taean-gun
KR|KRTGA|Tonghae
KR|KRTGH|Donghae
KR|KRTJI|Dangjin
KR|KRTSN|Daesan/Seosan
KR|KRTYG|Tongyeong
KR|KRULL|Ulleung
KR|KRUSN|Ulsan
KR|KRWND|Wando-gun
KR|KRYGP|Yonggipo
KR|KRYOC|Yochon
KR|KRYOS|Yeosu
KR|KRYPD|Yeonpyeongdo
KW|KWDOH|Doha, KW
KW|KWJBD|Jebel Dhana
KW|KWKHT|As Sulaybikhat
KW|KWKWI|Kuwait
KW|KWKWM|Khor al Mufatta
KW|KWMEA|Mina' al Ahmadi
KW|KWMIB|Mina' 'Abd Allah
KW|KWMIS|Mina Saud
KW|KWMZR|Mina Al Zour
KW|KWSAA|Shuaiba
KW|KWSAL|As Salimiyah
KW|KWSMY|Salmiya
KW|KWSWK|Shuwaikh
KY|KYGEC|Georgetown, Grand Cayman
KZ|KZAAU|Aktau
KZ|KZBTN|Bautino
KZ|KZTAU|Temirtau
LB|LBACT|Amchit
LB|LBBEY|Beirut
LB|LBBRU|Brummana
LB|LBBYL|Byblos
LB|LBCHK|Chekka
LB|LBDRA|Dora
LB|LBJIE|Jieh
LB|LBKHA|Khalde
LB|LBKYE|Tripoli, LB
LB|LBLN8|Bekaa
LB|LBOUZ|Ouzai
LB|LBSAY|Sayda
LB|LBSEL|Selaata
LB|LBSUR|Sur (Tyre)
LB|LBZHR|Zahrani Terminal
LB|LBZUK|Zouk
LC|LCCAS|Castries
LC|LCCDS|Cul de Sac
LC|LCVIF|Vieux Fort
LK|LKBRW|Beruwala
LK|LKBTC|Batticoloa
LK|LKCMB|Colombo
LK|LKGAL|Galle
LK|LKHBA|Hambantota
LK|LKJAF|Jaffna
LK|LKJCT|Jaya Container Terminal
LK|LKKAL|Kalpitiya
LK|LKKAY|Kayts
LK|LKKCT|Koggala
LK|LKKNK|Kankesanturai
LK|LKKON|Kondavattavan
LK|LKMAN|Mannar
LK|LKMAW|Mawella
LK|LKMUL|Mulativu
LK|LKOLU|Oluvil
LK|LKPPE|Point Pedro
LK|LKSGT|South Asia Gateway Terminal
LK|LKTAL|Talaimannar
LK|LKTRR|Trincomalee
LK|LKUCT|Unity Container Terminal
LR|LRCMT|Cape Mount
LR|LRCPA|Cape Palmas
LR|LRFIM|Fimibo
LR|LRGBS|Grand Bassa
LR|LRGRE|Greenville, LR
LR|LRHAR|Harper
LR|LRLOB|Lower Buchanan
LR|LRMAR|Marshall, LR
LR|LRMLW|Monrovia
LR|LRROX|Robertsport
LR|LRRVC|River Cess
LR|LRSAB|Sarioe Bay
LR|LRSAZ|Sasstown
LR|LRSNI|Sinoe
LR|LRTRT|Trade Town
LR|LRUCN|Buchanan
LT|LTBOT|Botinge
LT|LTKLJ|Klaipeda
LT|LTMLM|Malku ilankos juru uosto PVP/Klaipeda
LT|LTMOM|Molo juru uosto PVP/Klaipeda
LT|LTPLM|Pilies juru uosto PVP/Klaipeda
LU|LUBKM|Bech-Kleinmacher
LU|LUEZT|Esch-sur-Alzette
LU|LUHDK|Huldange
LU|LULUX|Luxembourg
LU|LUMRT|Mertert
LU|LUROD|Rodange
LU|LUWLG|Wormeldange
LU|LUXXX|RIS Inland waterways, LU
LU|LUZXC|Grundhof
LV|LVEGE|Engure
LV|LVLPX|Liepaja
LV|LVMRX|Mersrags
LV|LVPVT|Pavilosta
LV|LVRIX|Riga
LV|LVROJ|Roja
LV|LVSAL|Salacgriva
LV|LVSKU|Skulte
LV|LVVNT|Ventspils
LV|LVZJA|Jurmala
LY|LYABA|Al Bayda
LY|LYABK|Abu Kammash
LY|LYAPO|Apollonia
LY|LYBAR|Bardiyah
LY|LYBEN|Bingazi (Benghazi)
LY|LYBOU|El Bouri
LY|LYBUA|Bu'ayrat al Hasun
LY|LYDRX|Darnah
LY|LYELK|El Choms
LY|LYESI|As Sidr
LY|LYKHO|Al Khums
LY|LYLMQ|Marsa Brega
LY|LYMEH|Marsa El Hania
LY|LYMEL|Mellitah (Qasr Ahmed)
LY|LYMHR|Marsa el Hariga
LY|LYMRA|Misurata
LY|LYMTH|Melittah
LY|LYRLA|Ras Lanuf
LY|LYSOU|Soussah
LY|LYSRT|Sirte (Surt)
LY|LYTAG|Tagiura
LY|LYTIP|Tripoli, LY
LY|LYTOA|Toulmeitha
LY|LYTOB|Tobruk
LY|LYTUK|Tukrah
LY|LYZAW|Az Zawiyah
LY|LYZLI|Zliten
LY|LYZUA|Zuara
MA|MA6KN|Souq Larb'A Al Gharb
MA|MAAGA|Agadir
MA|MAAHU|Al Hoceima
MA|MAANZ|Anza
MA|MAASI|Asilah
MA|MAAZE|Azemmour
MA|MABUJ|Boujdour
MA|MACAS|Casablanca
MA|MAD2V|Ar Rommani
MA|MAELJ|El Jadida
MA|MAESS|Essaouira
MA|MAEUN|Laayoune (El Aaiun)
MA|MAJFL|Jorf Lasfar
MA|MALAR|Larache
MA|MAMDI|M'dig
MA|MAMOH|Mohammedia
MA|MANDR|Nador
MA|MANNA|Kenitra (ex Port Lyautey)
MA|MANPS|Nouveau Port Safi, Sidi Boudenyan
MA|MANWM|Nador West Med
MA|MAPTM|Tanger Med
MA|MARBA|Rabat
MA|MAREM|Ras El Ma
MA|MARNA|Roches Noires
MA|MASAL|Sale
MA|MASFI|Safi
MA|MASII|Sidi Ifni
MA|MASMD|Ait Melloul
MA|MATEM|Temara
MA|MATNG|Tangier
MA|MATTU|Tetouan
MA|MAVIL|Dakhla
MC|MCMCM|Monte-Carlo
MC|MCMON|Monaco
MD|MDGIU|Giurgiulesti
MD|MDXXX|RIS Inland waterways, MD
ME|MEBAR|Bar
ME|MEBIJ|Bijela
ME|MEBUD|Budva
ME|MEHNO|Hercegnovi
ME|MEIGL|Igalo
ME|MEKOT|Kotor
ME|MEPVC|Petrovac
ME|MERSN|Risan (Risano)
ME|METIV|Tivat
ME|MEULC|Ulcinj
ME|MEZEL|Zelenika
MF|MFGES|Galisbay
MF|MFMAR|Marigot, MF
MG|MGADK|Androka
MG|MGANM|Antalaha
MG|MGBIK|Brickaville
MG|MGBMD|Belo
MG|MGBPY|Besalampy
MG|MGBRR|Barren Islands
MG|MGDIE|Antsiranana
MG|MGDWB|Soalala
MG|MGEHL|Ehoala
MG|MGFTU|Fort Dauphin (Toalagnaro)
MG|MGHLV|Hell-Ville
MG|MGMJN|Majunga (Mahajanga)
MG|MGMNJ|Mananjary
MG|MGMOB|Manombo
MG|MGMOQ|Morondava
MG|MGMXM|Morombe
MG|MGMXT|Maintirano
MG|MGNOS|Nosy-Be
MG|MGNOV|Nosy-Varika
MG|MGPSL|Port Saint Louis
MG|MGRVA|Farafangana
MG|MGSVB|Sambava
MG|MGTLE|Tulear (Toliara)
MG|MGTMM|Tamatave (Toamasina)
MG|MGTOA|Toamasina
MG|MGVAT|Vatomandry
MG|MGVEH|Vehiperro
MG|MGVVB|Mahanoro
MG|MGWMN|Maroantsetra
MG|MGWMR|Mananara
MG|MGWVK|Manakara
MH|MHMAJ|Majuro
MH|MHTAR|Taroa
MK|MKDKJ|Demir Kapija
MK|MKNOD|Novi Dojran
MK|MKRAD|Radovis
MK|MKSNI|Sveti Nikole
MM|MMAKY|Akyab (Sittwe)
MM|MMBIL|Bilin
MM|MMBOG|Bogale
MM|MMBSX|Bassein
MM|MMHEB|Henzada
MM|MMINS|Insein
MM|MMKYA|Kyaiklat
MM|MMKYP|Kyaukpyu
MM|MMMAR|Martaban
MM|MMMER|Mergui
MM|MMMNU|Mawlamyine (Moulmein)
MM|MMMUR|Murdon
MM|MMMXE|Male, MM
MM|MMPEG|Pegu
MM|MMRGN|Yangon
MM|MMSNW|Thandwe (ex Sandoway)
MM|MMTAS|Tah Sala
MM|MMTAV|Tavoy
MM|MMTEN|Tanintharyi
MM|MMTER|Terutao Island
MM|MMTHA|Thaton
MM|MMTLA|Thilawa
MM|MMVIC|Victoria Point
MM|MMXYE|Ye
MO|MOMFM|Macau, MO
MP|MPSPN|Saipan
MQ|MQADA|Les Anses-d'Arlet
MQ|MQFDF|Fort-de-France
MQ|MQKF4|Le Vauclin
MQ|MQLER|Le Robert
MQ|MQPFI|Le Marigot
MQ|MQQPC|Port de Fort-de-France Pt.
MQ|MQSF4|Le Precheur
MQ|MQWF3|Case-Pilote
MR|MRNDB|Nouadhibou
MR|MRNKC|Nouakchott
MR|MRPCE|Point Central
MR|MRROS|Rosso
MS|MSLTB|Little Bay
MS|MSPLY|Plymouth, MS
MT|MTBAL|Balzan
MT|MTBLA|Blata l'Bajda
MT|MTBZE|Birzebbugia
MT|MTCKW|Cirkewwa
MT|MTDIS|Malta Freeport Distripark
MT|MTDMP|Delimara
MT|MTFLO|Floriana
MT|MTGHA|Ghargur
MT|MTGZI|Gzira
MT|MTKIR|Kirkop
MT|MTMAR|Marsaxlokk
MT|MTMGZ|Mgarr, Gozo
MT|MTMLA|Valletta
MT|MTMSA|Marsa
MT|MTMSS|Marsaskala
MT|MTMSX|Marsamxett
MT|MTSLM|Sliema
MT|MTSPB|Saint Paul's Bay (San Pawl il-Bahar)
MT|MTTAR|Tarxien
MU|MUABN|Albion
MU|MUBAM|Bambous
MU|MUCUR|Curepipe
MU|MUPLU|Port Louis
MU|MUPMA|Port Mathurin
MU|MUTAM|Tamarin
MV|MVADU|Addu
MV|MVBAL|Baa Atoll
MV|MVCPP|Coastline Private Port
MV|MVHHE|Hulhule Island
MV|MVHID|Halaveli
MV|MVHMT|Hulhumale
MV|MVHTP|Hithadhoo Port
MV|MVKDP|Kulhudhuffushi Port
MV|MVKEL|Kelai
MV|MVKFP|Koodoo Fisheries
MV|MVKUL|Kulhudhuffushi
MV|MVMCP|Male' Commercial Harbor
MV|MVMGP|Maldive Gas
MV|MVMLE|Male, MV
MV|MVMMP|Maamigili Port
MV|MVRGI|Rangali
MV|MVVHP|Villa Hakatha
MW|MWCPK|Chipoka
MW|MWTHY|Thyolo
MX|MX4TE|Tepetlixpac
MX|MX9AS|Xochimancas
MX|MXAAO|Camargo
MX|MXABB|Atunes
MX|MXACA|Acapulco
MX|MXACM|Acolman
MX|MXANH|Acanceh
MX|MXAOB|Alvaro Obregon
MX|MXAPR|Agua Prieta
MX|MXARZ|Arizpe
MX|MXATM|Altamira, MX
MX|MXATN|Amatitan
MX|MXAVD|Alvarado, MX
MX|MXBDR|Boca del Rio
MX|MXCAT|Cayo Arcas Terminal
MX|MXCDD|Ciudad Madero
MX|MXCED|Cedros
MX|MXCME|Ciudad del Carmen
MX|MXCOA|Coatzacoalcos
MX|MXCPE|Campeche
MX|MXCRI|Cedros Island
MX|MXCSG|Ciudad Sahagun
MX|MXCSL|Cabo San Lucas
MX|MXCTL|Cuautla
MX|MXCTM|Chetumal
MX|MXCTX|Cotaxtla
MX|MXCZM|Cozumel
MX|MXDBT|Dos Bocas Terminal
MX|MXDHD|Dolores Hidalgo
MX|MXEA2|Barretal
MX|MXELD|Eldorado
MX|MXEPM|Empalme
MX|MXESE|Ensenada
MX|MXFRN|Frontera
MX|MXGET|General Teran
MX|MXGRA|Granjas
MX|MXGSV|Guasave
MX|MXGYM|Guaymas
MX|MXHTO|Huatulco (Santa Maria Huatulco)
MX|MXHUN|Hunucma
MX|MXISJ|Isla Mujeres
MX|MXJDZ|Juchitan de Zaragoza
MX|MXJMN|Jimenez
MX|MXJZA|Jerez
MX|MXLAP|La Paz, MX
MX|MXLTJ|La Troje
MX|MXLTO|Loreto
MX|MXLZC|Lazaro Cardenas
MX|MXMAZ|Mazamitla
MX|MXMHT|Magdalena/Hostotipaquillo
MX|MXMID|Merida
MX|MXMRE|Morro Redondo
MX|MXMTT|Minatitlan
MX|MXMZT|Mazatlan
MX|MXNAN|Nanchital
MX|MXNAU|Nautla
MX|MXOBR|Obregon
MX|MXPAJ|Pajaritos
MX|MXPBJ|Punta Baja
MX|MXPCM|Playa del Carmen
MX|MXPGO|Progreso
MX|MXPIB|Port Isabel, MX
MX|MXPIC|Pichilingue
MX|MXPMD|Puerto Madero
MX|MXPMS|Puerto Morelos
MX|MXPMX|Puerto Mexico
MX|MXPNG|Puerto Angel
MX|MXPPE|Puerto Penasco
MX|MXPTA|Puerta
MX|MXPUL|Puerto Libertad
MX|MXPVN|Punta Venado
MX|MXPVR|Puerto Vallarta
MX|MXRBG|Rabon Grande/Coatzacoalcos
MX|MXRBV|Ciudad Rio Bravo
MX|MXRST|Rosarito Terminal
MX|MXSBS|San Blas
MX|MXSCR|San Carlos, MX
MX|MXSCX|Salina Cruz
MX|MXSEY|Seybaplaya
MX|MXSFE|San Felipe
MX|MXSGX|San Miguel Xoxtla
MX|MXSJC|San Juan de la Costa
MX|MXSLO|San Lorenzo, MX
MX|MXSMI|Isla San Marcos
MX|MXSN2|Santa Ana, MX
MX|MXSRL|Santa Rosalia
MX|MXSTT|Santa Teresa
MX|MXTAB|Chiltepec
MX|MXTAK|Takuntah
MX|MXTAM|Tampico
MX|MXTCU|Tecuala
MX|MXTEN|Tenabo
MX|MXTIJ|Tijuana
MX|MXTJT|Tlalpan
MX|MXTMP|Tamaulipas
MX|MXTPB|Topolobampo
MX|MXTPX|Santa Cruz Tepexpan
MX|MXTUX|Tuxpan
MX|MXTXC|Tiaxcala
MX|MXTXH|Telixtlahuaca
MX|MXVER|Veracruz
MX|MXVNR|Villa Nicolas Romero
MX|MXXAL|Xalostoc
MX|MXXIH|Zihuatanejo
MX|MXYUK|Yukalpeten
MX|MXZCA|Cadereyta Jimenez
MX|MXZIH|Ixtapa/Zihuatanejo
MX|MXZIP|Ixtapaluca
MX|MXZKP|Zakapu
MX|MXZLO|Manzanillo, MX
MX|MXZRZ|Zaragoza, MX
MY|MYABU|Abu
MY|MYANG|Angsi
MY|MYASQ|Teronoh
MY|MYBAG|Bagan Datok
MY|MYBAK|Batang Kali
MY|MYBAT|Batu Pahat
MY|MYBAU|Bau, Sarawak
MY|MYBBA|Batu Batu, Sabah
MY|MYBDV|Bandau, Sabah
MY|MYBEA|Beaufort, MY
MY|MYBEL|Beluran, Sabah
MY|MYBGG|Bunan Gega, Sarawak
MY|MYBGR|Bunga Raya
MY|MYBGU|Bangau
MY|MYBIA|Biawak, Sarawak
MY|MYBKI|Kota Kinabalu, Sabah
MY|MYBKP|Bakapit
MY|MYBLG|Belaga, Sarawak
MY|MYBLI|Batu Lintang, Sarawak
MY|MYBMA|Bandar Maharani
MY|MYBNG|Binatang, Sarawak
MY|MYBNT|Benut, Johor
MY|MYBRU|Pulau Bruit
MY|MYBSE|Sematan, Sarawak
MY|MYBST|Kuala Besut
MY|MYBTG|Betong, Sarawak
MY|MYBTK|Bandar Tenggara
MY|MYBTM|Batu Maung
MY|MYBTN|Bintangor
MY|MYBTU|Bintulu, Sarawak
MY|MYBTW|Batu Kawan
MY|MYBWH|Bagan Luar (Butterworth)
MY|MYCEN|Cendor
MY|MYDDW|Danjindawai
MY|MYDGN|Kuala Dungun
MY|MYDRO|Daro, Sarawak
MY|MYEND|Endau
MY|MYHUM|Hutan Melintang
MY|MYJAM|Jambongan, Sabah
MY|MYJEL|Jelutong
MY|MYJHB|Johor Bahru
MY|MYKAB|Kabong, Sarawak
MY|MYKBA|Kuala Baram
MY|MYKBD|Kota Belud, Sabah
MY|MYKBE|Kuala Belud, Sabah
MY|MYKBR|Kota Bharu
MY|MYKBS|Kuala Besar
MY|MYKCH|Kuching, Sarawak
MY|MYKEM|Kemaman
MY|MYKES|Kejit
MY|MYKET|Kertih
MY|MYKIJ|Kijal
MY|MYKIM|Kimanis, Sabah
MY|MYKKH|Kuala Kedah
MY|MYKKP|Kukup
MY|MYKPN|Kepong
MY|MYKPS|Kuala Perlis
MY|MYKPU|Kuala Penyu, Sabah
MY|MYKRE|Krety
MY|MYKSD|Kuala Sedili
MY|MYKSG|Kuala Segama, Sabah
MY|MYKSL|Kuala Selangor
MY|MYKSS|Kota Sarang Semut
MY|MYKTI|Kota Tinggi
MY|MYKUA|Kuantan (Tanjong Gelang)
MY|MYKUD|Kudat, Sabah
MY|MYKUG|Kuala Gula
MY|MYKUN|Kunak, Sabah
MY|MYLAU|Pulau Indah
MY|MYLBH|Labuan Haji
MY|MYLBU|Labuan, Sabah
MY|MYLDU|Lahad Datu, Sabah
MY|MYLGG|Lingga, Sarawak
MY|MYLGK|Langkawi
MY|MYLMN|Limbang, Sarawak
MY|MYLPK|Northport/Pt Klang
MY|MYLUM|Lumut, MY
MY|MYLUN|Lundu, Sarawak
MY|MYLUT|Lutong, Sarawak
MY|MYLWY|Lawas, Sarawak
MY|MYMAN|Manjung
MY|MYMBK|Merbok
MY|MYMBS|Menumbok
MY|MYMEM|Mempakul, Sabah
MY|MYMEN|Nenasi
MY|MYMEP|Mersing
MY|MYMKM|Mukah, Sarawak
MY|MYMKZ|Malacca
MY|MYMUA|Muar
MY|MYMUD|Muda Marine Terminal
MY|MYMUR|Marudi, Sarawak
MY|MYMYY|Miri, Sarawak
MY|MYNII|Nilai
MY|MYPAL|Paloh, Sarawak
MY|MYPAN|Panchang
MY|MYPAS|Pasir Gogok
MY|MYPBA|Pulau Batik, Sabah
MY|MYPDI|Port Dickson
MY|MYPED|Pedena
MY|MYPEN|Penang (Georgetown)
MY|MYPGG|Pengerang
MY|MYPGU|Pasir Gudang, Johor
MY|MYPHI|Pasir Hitam
MY|MYPJK|Pulau Jarak
MY|MYPKG|Port Klang (Pelabuhan Klang)
MY|MYPKK|Pengkalan Kubor
MY|MYPMT|Penara Marine Terminal
MY|MYPND|Pending
MY|MYPOW|Pontian
MY|MYPPI|Pulau Pisang
MY|MYPRA|Perai
MY|MYPRN|Kuala Rompin
MY|MYPTB|Pulau Tambisan, Sabah
MY|MYPUN|Punang, Sarawak
MY|MYREJ|Rejang, Sarawak
MY|MYSAM|Samu
MY|MYSAR|Sarikei
MY|MYSBT|Sabahat
MY|MYSBW|Sibu, Sarawak
MY|MYSDK|Sandakan, Sabah
MY|MYSDM|Sindumin
MY|MYSDR|Sundar, Sarawak
MY|MYSEJ|Sejingkat, Sarawak
MY|MYSEL|Selalang, Sarawak
MY|MYSEP|Sepang, Selangor
MY|MYSGG|Sungai Udang
MY|MYSGM|Segamat
MY|MYSHA|Shah Alam
MY|MYSIJ|Sijingkat
MY|MYSIL|Silay
MY|MYSIP|Samalaju
MY|MYSIR|Siran
MY|MYSME|Sri Medan
MY|MYSMG|Simanggang, Sarawak
MY|MYSMJ|Simunjan, Sarawak
MY|MYSMM|Semporna, Sabah
MY|MYSNP|North Pt
MY|MYSNR|Senari - Sarawak
MY|MYSPG|Simpangan, Sabah
MY|MYSPT|Sipitang, Sabah
MY|MYSRE|Sungai Rengit
MY|MYSRK|Sirikin, Sarawak
MY|MYSUM|Sungai Merah
MY|MYSUP|Sungai Udang Port
MY|MYSUW|Sungai Way
MY|MYTAG|Tanjung Lembung
MY|MYTAI|Tampoi
MY|MYTAS|Telok Intan
MY|MYTAT|Tapis Terminal
MY|MYTBA|Tanjong Baran
MY|MYTBE|Tanjong Berhala
MY|MYTBI|Tanjong Bin
MY|MYTDA|Tanjong Dawai
MY|MYTEN|Tengku, Sabah
MY|MYTGE|Tanjung Gelang
MY|MYTGG|Kuala Terengganu
MY|MYTJH|Batu Gajah
MY|MYTKI|Tanjong Kidurong
MY|MYTLA|Kampung Tanjung Langsat
MY|MYTMB|Tumbum
MY|MYTMG|Tomanggong
MY|MYTMP|Tanjung Manis
MY|MYTOD|Tioman
MY|MYTPP|Tanjung Pelepas
MY|MYTRB|Teluk Rubiah
MY|MYTRM|Telok Ramunia
MY|MYTSR|Tanjong Surat
MY|MYTTE|Tandjung Tengelili
MY|MYTUB|Tubau
MY|MYTUM|Tumpat
MY|MYTUN|Tungku
MY|MYTWU|Tawau, Sabah
MY|MYWAL|Wallace Bay, Sabah
MY|MYWES|Weston, Sabah
MY|MYXPQ|Port Klang (Ferry Port)
MZ|MZANO|Angoche
MZ|MZBEL|Bela Vista
MZ|MZBEW|Beira
MZ|MZCOR|Coropoa
MZ|MZIBO|Ibo
MZ|MZINE|Chinde
MZ|MZINH|Inhambane
MZ|MZMAT|Matola
MZ|MZMCU|Macuse
MZ|MZMEM|Memba
MZ|MZMMW|Moma
MZ|MZMNC|Nacala
MZ|MZMOR|Morrumbene
MZ|MZMPM|Maputo
MZ|MZMSG|Massinga
MZ|MZMZB|Mocimboa da Praia
MZ|MZMZQ|Mocambique
MZ|MZNSO|Nova Sofala
MZ|MZPBE|Porto Belo, MZ
MZ|MZPEB|Pebane
MZ|MZPOL|Pemba, MZ
MZ|MZUEL|Quelimane
NA|NALUD|Luderitz
NA|NARUA|Ruacana
NA|NAWVB|Walvis Bay
NC|NCDUS|Ducos
NC|NCKOU|Kouaoua
NC|NCLIF|Lifou
NC|NCMEE|Mare
NC|NCMTD|Le Mont-Dore
NC|NCNAK|Nakety
NC|NCNEP|Nepoui
NC|NCNOU|Noumea
NC|NCPAA|Paagoumene
NC|NCPNY|Prony
NC|NCPOR|Poro
NC|NCTHI|Thio
NC|NCTON|Tontouta Apt
NC|NCTUD|Teoudie
NC|NCVAV|Vavouto
NC|NCWAL|Wala
NG|NGABM|Agbami
NG|NGABO|Abonnema
NG|NGADO|Ado, NG
NG|NGAKP|Akpo
NG|NGANA|Antan
NG|NGANB|Anambra
NG|NGANT|Anta
NG|NGAPP|Apapa
NG|NGBAD|Badagri
NG|NGBON|Bonny
NG|NGBRA|Brass
NG|NGBUR|Burutu
NG|NGCBQ|Calabar
NG|NGDEN|Denema
NG|NGEAT|Ea Terminal
NG|NGEKE|Eket
NG|NGERT|Erha Terminal
NG|NGESC|Escravos
NG|NGFLM|Falomo
NG|NGFOR|Forcados
NG|NGGRP|Greek Port
NG|NGIMA|Ima
NG|NGKIR|Kirikakiri
NG|NGKOK|Koko
NG|NGKT7|Katsina
NG|NGKUL|Kula
NG|NGLKK|Ibeju - Lekki
NG|NGLOS|Lagos, NG
NG|NGOBO|Que Oboe Terminal/Eket
NG|NGOKN|Okono
NG|NGOKR|Okrika
NG|NGOKW|Okwori
NG|NGONN|Onne
NG|NGORO|Oron
NG|NGOSO|Oso
NG|NGOYO|Oyo, NG
NG|NGPHC|Port Harcourt
NG|NGSOT|Sango Otta
NG|NGSPL|Sapele
NG|NGTIN|Tincan/Lagos
NG|NGWAR|Warri
NI|NI8LG|Totogalpa
NI|NIBEF|Bluefields
NI|NICIO|Corinto
NI|NIELB|El Bluff
NI|NILM8|Las Maderas
NI|NIMAC|Masachapa
NI|NIPIB|Puerto Isabel
NI|NIPRI|Prinzapolca
NI|NIPSN|Puerto Sandino
NI|NIPTI|Potosi
NI|NIPUZ|Puerto Cabezas
NI|NIRAM|Rama
NI|NISJS|San Juan del Sur
NI|NITPA|Tipitapa
NL|NLA2Z|Oud-Alblas
NL|NLAAL|Aalst, NL
NL|NLAAM|Aalsmeer
NL|NLABL|Alblasserdam
NL|NLAER|Almere
NL|NLAHO|Achthoven
NL|NLAKL|Akersloot
NL|NLALK|Alkmaar
NL|NLALM|Almelo
NL|NLAMB|Aalsmeerderbrug
NL|NLAME|Amersfoort
NL|NLAML|Ameland
NL|NLAMR|Amerongen
NL|NLAMS|Amsterdam
NL|NLANC|Sint Pancras
NL|NLANK|Everingen
NL|NLANP|Anna Paulowna
NL|NLAPN|Alphen aan den Rijn
NL|NLAPP|Appingedam
NL|NLARC|Arcen
NL|NLARI|Aarle Rixtel
NL|NLAWD|Albrandswaard
NL|NLBAN|Bant
NL|NLBDA|Birdaard
NL|NLBDR|Bilderdam
NL|NLBEG|Bergen aan Zee
NL|NLBEM|Bemmel
NL|NLBEV|Beverwijk
NL|NLBFD|Belfeld
NL|NLBGB|Bergambacht
NL|NLBGE|Baambrugge
NL|NLBGI|Bergerheide
NL|NLBGO|Barsingerhorn
NL|NLBGW|Borgsweer
NL|NLBHM|Bartlehiem
NL|NLBHS|Burghsluis
NL|NLBIT|Biest
NL|NLBLE|Blerick
NL|NLBLU|Berlicum
NL|NLBNE|Bunde
NL|NLBNH|Boarnsterhim
NL|NLBNM|Binnenmaas
NL|NLBNN|Beuningen
NL|NLBNU|Buggenum
NL|NLBNZ|Biddinghuizen
NL|NLBOG|Bodegraven
NL|NLBON|Born
NL|NLBOR|Borssele
NL|NLBOT|Botlek
NL|NLBRA|Baarland
NL|NLBRD|Breda
NL|NLBRI|Brielle
NL|NLBRM|Brummen
NL|NLBRO|Brouwershaven
NL|NLBRR|Barendrecht
NL|NLBRS|Breskens
NL|NLBSE|Bruinisse
NL|NLBSH|Bosscherheide
NL|NLBSK|Boskoop
NL|NLBSL|Beesel
NL|NLBST|Best
NL|NLBTA|Bourtange
NL|NLBTS|Beets
NL|NLBUD|Budel
NL|NLBUN|Bunschoten
NL|NLBVG|Burgervlotbrug
NL|NLBVI|Bovensmilde
NL|NLBWE|Burgwerd
NL|NLBWW|Boornzwaag over de Wielen
NL|NLBZM|Bergen op Zoom
NL|NLBZW|Boornzwaag
NL|NLCDP|De Cocksdorp
NL|NLCOE|Coevorden
NL|NLCPD|Camperduin
NL|NLCPI|Capelle aan den IJssel
NL|NLCRI|Creil, NL
NL|NLCUB|Culemborg
NL|NLCZD|Cadzand
NL|NLDBM|Den Bommel
NL|NLDBR|Domburg
NL|NLDEL|Delden
NL|NLDEV|Deventer
NL|NLDFT|Delft
NL|NLDHE|De Heen
NL|NLDHK|De Haukes
NL|NLDHO|Den Hool
NL|NLDHR|Den Helder
NL|NLDKO|De Kooy
NL|NLDMK|Demmerik
NL|NLDOE|Doesburg
NL|NLDOI|Doetinchem
NL|NLDOK|Dokkum
NL|NLDON|Dongen
NL|NLDOR|Dordrecht
NL|NLDRL|Driel
NL|NLDRO|Dronten
NL|NLDRP|De Rijp
NL|NLDSI|Doodstil
NL|NLDSM|Driesum
NL|NLDSO|De Strook
NL|NLDST|Deest
NL|NLDUG|Dukenburg
NL|NLDUM|Dreumel
NL|NLDVB|Dieverbrug
NL|NLDVT|Duivendrecht
NL|NLDWA|Dodewaard
NL|NLDZL|Delfzijl
NL|NLECD|Echteld
NL|NLEDM|Edam
NL|NLEEM|Eemshaven
NL|NLEFE|Eefde
NL|NLEHU|Echtenerbrug
NL|NLEIN|Eindhoven
NL|NLEKK|Ekkersrijt
NL|NLELB|Elburg
NL|NLELX|Ell
NL|NLENK|Enkhuizen
NL|NLENS|Enschede
NL|NLEPL|Empel
NL|NLERA|Erica
NL|NLEUR|Europoort
NL|NLEWK|Ewijk
NL|NLEWO|Eernewoude
NL|NLEXZ|Exmorrazijl
NL|NLFAR|Farmsum
NL|NLFJA|Fonejacht
NL|NLFKP|Fraamklap
NL|NLFOX|Foxhol
NL|NLGBG|Gramsbergen
NL|NLGDM|Geldermalsen
NL|NLGDO|Groot Dochteren
NL|NLGDR|Goedereede
NL|NLGE7|Meteren
NL|NLGET|Gendt
NL|NLGHO|Giethoorn
NL|NLGKN|Gaarkeuken
NL|NLGLL|Geulle
NL|NLGOE|Goes
NL|NLGOO|Goor
NL|NLGOR|Gorinchem
NL|NLGOU|Gouda
NL|NLGRA|'s-Gravendeel
NL|NLGRK|Groenendijk
NL|NLGRQ|Groningen
NL|NLGRW|Groeneweg
NL|NLGRZ|'s-Gravenzande
NL|NLGSS|Gasselternijveen
NL|NLGUN|Goudriaan
NL|NLGWD|Groenewoud
NL|NLGWO|Garmerwolde
NL|NLGWU|Geeuwenbrug
NL|NLHAA|Haarlem
NL|NLHAE|Haelen
NL|NLHAN|Hansweert/Schore
NL|NLHAR|Harlingen
NL|NLHBG|Hardenberg
NL|NLHBK|Haaldersbroek
NL|NLHDL|Hedel
NL|NLHEE|Heel
NL|NLHEJ|Heijen
NL|NLHFN|Haaften
NL|NLHGL|Hengelo
NL|NLHGM|Hoogmade
NL|NLHGS|Hardinxveld
NL|NLHIL|Hillegom
NL|NLHKK|Hoogkerk
NL|NLHKM|Hijkersmilde
NL|NLHKO|Hekendorp
NL|NLHLM|Helmond
NL|NLHLO|Heiloo
NL|NLHLR|Haarlemmerliede
NL|NLHLW|Holwerd
NL|NLHME|Holtheme
NL|NLHMI|Hoogersmilde
NL|NLHMS|Heemstede
NL|NLHNZ|Hengstdijk
NL|NLHOT|Holt
NL|NLHOU|Houten
NL|NLHOV|Hoogeveen
NL|NLHPE|Hempens
NL|NLHPL|Hoofdplaat
NL|NLHPT|Hoptille
NL|NLHRD|Harderwijk
NL|NLHRE|Haren, NL
NL|NLHRN|Hoorn
NL|NLHRV|Heerenveen
NL|NLHRW|Heerewaarden
NL|NLHSK|Harskamp
NL|NLHSL|Hellevoetsluis
NL|NLHSO|Holsloot
NL|NLHST|Haghorst
NL|NLHSW|Heeswijk
NL|NLHTB|'s-Hertogenbosch
NL|NLHTM|Hattem
NL|NLHTN|Hontenisse
NL|NLHTR|Heteren
NL|NLHUK|Heukelum
NL|NLHUM|Heumen
NL|NLHUN|Hunsel
NL|NLHVE|Havelte
NL|NLHVH|Hoek van Holland
NL|NLHVK|Hilvarenbeek
NL|NLHVS|Hilversum
NL|NLHXG|Hardinxveld-Giessendam
NL|NLHZK|Hazeldonk
NL|NLIJK|Krabbendijke
NL|NLIJM|IJmuiden/Velsen
NL|NLILO|Illikhoven
NL|NLISM|IJsselmuiden
NL|NLITR|Itteren
NL|NLKAI|Krimpen aan den IJssel
NL|NLKAM|Kampen
NL|NLKAT|Kats
NL|NLKHO|Kuikhorne
NL|NLKHR|Kolhorn
NL|NLKHV|Ketelhaven
NL|NLKKO|Kakeshoek
NL|NLKLM|Kollum
NL|NLKLU|Klundert
NL|NLKLV|Kloosterveen
NL|NLKLZ|Klazienaveen
NL|NLKMS|Krammersluizen
NL|NLKNT|Keent
NL|NLKPE|Kelpen
NL|NLKRD|Kerkdriel
NL|NLKRE|Kreil
NL|NLKRI|'t Kruis
NL|NLKSL|Kessel
NL|NLKST|Kesteren
NL|NLKTN|Kantens
NL|NLKTV|Katerveer
NL|NLKWR|Katwijk aan den Rijn
NL|NLKZV|Keizersveer
NL|NLLAN|Lauwersoog
NL|NLLAV|Loenen aan de Vecht
NL|NLLAW|Lage Weide
NL|NLLDD|Leiderdorp
NL|NLLEM|Lemsterland
NL|NLLEN|Lieren
NL|NLLEO|Leons
NL|NLLES|Leens
NL|NLLEY|Lelystad
NL|NLLGB|Landgoed Baest
NL|NLLGD|Lageland
NL|NLLGI|Langelille
NL|NLLID|Leiden
NL|NLLIE|Lienden
NL|NLLIJ|Lijnden
NL|NLLIT|Lith, NL
NL|NLLKN|'t Leuken
NL|NLLME|Limmel
NL|NLLNO|Loenersloot
NL|NLLRD|Leerdam
NL|NLLRU|Leimuiderbrug
NL|NLLTO|Lithoijen
NL|NLLTS|Laatste Stuiver
NL|NLLWE|Lalleweer
NL|NLLWG|Langeweg
NL|NLLWO|Lippenwoude
NL|NLLWR|Leeuwarden
NL|NLLZA|Lage Zwaluwe
NL|NLMAK|Makkum
NL|NLMAR|Markelo
NL|NLMAU|Maurik
NL|NLMDG|Muiderberg
NL|NLMDI|Middenbeemster
NL|NLMDT|Mildert
NL|NLMDU|Middelstum
NL|NLMEH|Mesch
NL|NLMEP|Meppel
NL|NLMEW|Meerlo-Wansum
NL|NLMGT|Molengat
NL|NLMHU|Maarhuizen
NL|NLMID|Middelburg
NL|NLMIE|Mierlo
NL|NLMIH|Middelharnis
NL|NLMJA|Mandjeswaard
NL|NLMKE|Munnekeburen
NL|NLMKM|Wonseradeel/Makkum
NL|NLMKN|Marken
NL|NLMLA|Middelaar
NL|NLMLR|Millingen aan de Rijn
NL|NLMNH|Mijnsheerenland
NL|NLMNU|Menaldum
NL|NLMOE|Moerdijk
NL|NLMOK|Mook
NL|NLMOL|Molenhoek
NL|NLMSB|Maasbracht
NL|NLMSL|Maassluis
NL|NLMST|Maastricht
NL|NLMSV|Maasvlakte
NL|NLMSW|Mensingeweer
NL|NLMUD|Muiden
NL|NLMWD|Midwolda
NL|NLN8W|Nieuwerkerke
NL|NLNAM|Nieuw-Amsterdam
NL|NLNAW|Naaldwijk
NL|NLNBG|Nieuwerbrug
NL|NLNBU|Nieuwe Brug
NL|NLND5|Dreischor
NL|NLNDB|Nederhorst den Berg
NL|NLNDL|Noordwijk aan Zee
NL|NLNEC|Neck
NL|NLNES|Nes
NL|NLNEV|Veen
NL|NLNGV|Nigtevecht
NL|NLNIE|Nieuwerkerk aan den IJssel
NL|NLNIJ|Nijmegen
NL|NLNIU|Nieuwdorp
NL|NLNKK|Nijkerk
NL|NLNPZ|Usquert
NL|NLNRG|Norg
NL|NLNSA|Nes aan de Amstel
NL|NLNSD|Nieuw-Scheemda
NL|NLNST|Nederasselt
NL|NLNSU|Nessersluis
NL|NLNSZ|Nieuwe Statenzijl
NL|NLNTJ|Neeltje Jans
NL|NLNWG|Nieuwegein
NL|NLNWJ|Noordwelle
NL|NLNWO|Nieuwolda
NL|NLNZ8|Noordeloos
NL|NLNZJ|Nijezijl
NL|NLOBL|Oud-Beijerland
NL|NLODL|Odiliapeel
NL|NLODR|Ouderkerk aan de Amstel
NL|NLOGA|Oudega
NL|NLOGE|Oegstgeest
NL|NLOGN|Oud Gein
NL|NLOGP|Ooltgensplaat
NL|NLOHI|Oudeschild
NL|NLOHM|Oosthem
NL|NLOHW|Oude Schouw
NL|NLOHZ|Oosthuizen
NL|NLOIH|Oirschot
NL|NLOLS|Oosterlittens
NL|NLOMD|Roermond
NL|NLOME|Oostermeer
NL|NLOMH|Oostmahorn
NL|NLOOS|Oosterhout
NL|NLORJ|Oudenrijn
NL|NLORL|Oterleek
NL|NLOSG|Oud-Sabbinge
NL|NLOSK|Overschild
NL|NLOSS|Oss
NL|NLOVG|Overberg
NL|NLOZL|Ossenzijl
NL|NLOZU|Oud-Zuilen
NL|NLPAP|Papendrecht
NL|NLPER|Pernis
NL|NLPHL|Panheel
NL|NLPTG|Poortugaal
NL|NLPUM|Purmerend
NL|NLPZI|Pieterzijl
NL|NLQCU|Elst
NL|NLQDG|Lisse
NL|NLQDS|Raalte
NL|NLRAS|Ravenstein
NL|NLRBG|Rijnsburg
NL|NLRBO|Robbenoord
NL|NLRED|Ried
NL|NLREW|Reimerswaal
NL|NLRHD|Rheden
NL|NLRID|Ridderkerk
NL|NLRIJ|Rijs
NL|NLRLA|Rilland
NL|NLRNK|Renkum
NL|NLROC|Rockanje
NL|NLROZ|Rozenburg
NL|NLRPL|Ramspol
NL|NLRSH|Rijsenhout
NL|NLRSL|Roompotsluis
NL|NLRST|Roosteren
NL|NLRSW|Rijnsaterwoude
NL|NLRTG|Rustenburg
NL|NLRTM|Rotterdam, NL
NL|NLRUK|Breukelen
NL|NLRUT|Rutten
NL|NLRYS|Rijswijk
NL|NLSAB|Saba, NL
NL|NLSAR|Sint Andries
NL|NLSAT|Stad aan 't Haringvliet
NL|NLSBS|Sijbrandahuis
NL|NLSBU|Schagerbrug
NL|NLSCA|Sprang
NL|NLSCE|Scheveningen
NL|NLSCH|Schagen
NL|NLSCI|Schiedam
NL|NLSDB|Standdaarbuiten
NL|NLSDM|Stadsdam
NL|NLSDN|Steenderen
NL|NLSDW|Schildwolde
NL|NLSHH|Schoonhoven
NL|NLSHO|Schermerhorn
NL|NLSKG|Slijkenburg
NL|NLSKL|Stieltjeskanaal
NL|NLSKM|Slikkendam
NL|NLSKW|Schalkwijk
NL|NLSL7|Ijsselsteyn
NL|NLSLD|Sliedrecht
NL|NLSLO|Slochteren
NL|NLSLT|Sloten
NL|NLSLU|Sluiskil
NL|NLSMD|Scheemda
NL|NLSMG|Sint Michielsgestel
NL|NLSMI|Smilde
NL|NLSML|Smallingerland
NL|NLSMO|Schiermonnikoog
NL|NLSMV|Sint Maartensvlotbrug
NL|NLSMZ|Scheemderzwaag
NL|NLSND|Schijndel
NL|NLSNN|Sint-Annaland
NL|NLSON|Son
NL|NLSOP|Stolpen
NL|NLSPI|Spijkenisse
NL|NLSPT|Stompetoren
NL|NLSPV|Stolpervlotbrug
NL|NLSRD|Scharendijke
NL|NLSRE|Streefkerk
NL|NLSRL|Schoorl
NL|NLSRT|Stroe
NL|NLSSO|Bussloo
NL|NLSTD|Stellendam
NL|NLSTO|'t Stort
NL|NLSVG|Sas van Gent
NL|NLSVN|Stavenisse
NL|NLSWK|Sleeuwijk
NL|NLSWL|Schouwerzijl
NL|NLSZL|Schoterzijl
NL|NLTEX|Texel
NL|NLTHD|Ter Heijde
NL|NLTHE|'t Horntje
NL|NLTHO|Tholen
NL|NLTKM|Tolkamer
NL|NLTKW|Tjerkwerd
NL|NLTLB|Tilburg
NL|NLTMZ|Termunterzijl
NL|NLTNZ|Terneuzen
NL|NLTOK|Tollebeek
NL|NLTOR|Torontostraat
NL|NLTRO|Terhorne
NL|NLTSL|Terschelling
NL|NLTTE|Lettele
NL|NLTUL|Tuil
NL|NLTWA|'t Waar
NL|NLUFE|Uffelte
NL|NLULR|Ulrum
NL|NLUMO|Urmond
NL|NLURK|Urk
NL|NLUTG|Uitgeest
NL|NLUTR|Uitermeer
NL|NLVAN|Vianen
NL|NLVAR|Varsen
NL|NLVDM|Veendam
NL|NLVDN|Vredenduin
NL|NLVEL|Velsen
NL|NLVEN|Venlo
NL|NLVER|Veere, NL
NL|NLVGB|Voetangelbrug
NL|NLVIE|Vierlingsbeek
NL|NLVKR|Volkerak
NL|NLVKS|Valkenisse
NL|NLVLA|Vlaardingen
NL|NLVLI|Vlissingen
NL|NLVLL|Vlieland
NL|NLVNO|Veenoord
NL|NLVOB|Voorburg
NL|NLVOS|Voorschoten
NL|NLVRA|Vrouwenakker
NL|NLVSN|Velsen-Noord
NL|NLVVL|Vierverlaten
NL|NLVWD|Vlagtwedde
NL|NLWAA|Waalre
NL|NLWAD|Waddinxveen
NL|NLWAS|Wanssum
NL|NLWBD|Wijk bij Duurstede
NL|NLWBK|Westerbork
NL|NLWBO|Westbroek
NL|NLWCM|Woudrichem
NL|NLWDE|Waarde
NL|NLWEL|Well
NL|NLWEU|Weurt
NL|NLWGD|West-Graftdijk
NL|NLWGR|Wieringermeer
NL|NLWGW|Wageningen, NL
NL|NLWHD|Wilhelminadorp
NL|NLWHO|Wehe-den Hoorn
NL|NLWHU|Warfhuizen
NL|NLWHZ|Waterhuizen
NL|NLWIG|Wijnbergen
NL|NLWIU|Wiuwert
NL|NLWIW|Wieringerwerf
NL|NLWKD|Werkendam
NL|NLWKG|Wolsumerketting
NL|NLWKP|Westkapelle
NL|NLWKS|Weakens
NL|NLWKU|Workum
NL|NLWLK|Waalwijk
NL|NLWMO|Wormer
NL|NLWNS|Winsum
NL|NLWOR|Woerden
NL|NLWRG|Wieringen/Den Oever
NL|NLWRM|Warmond
NL|NLWRP|Welsrijp
NL|NLWRT|Weert
NL|NLWSC|Winschoten
NL|NLWSO|Walsoorden
NL|NLWSP|Weesp
NL|NLWTE|West-Terschelling
NL|NLWTN|Warten
NL|NLWTZ|Westzaan
NL|NLXXX|RIS Inland waterways, NL
NL|NLYSK|Yerseke
NL|NLZAA|Zaandam
NL|NLZBO|Zuidbroek
NL|NLZDL|Zuidlaren
NL|NLZE5|Scherpenisse
NL|NLZEI|Zuideinde
NL|NLZEW|Zeewolde
NL|NLZHO|Zwaanshoek
NL|NLZIE|Zierikzee
NL|NLZLD|Zoutelande
NL|NLZOU|Zoeterwoude
NL|NLZPO|Zandpol
NL|NLZPS|Zijpersluis
NL|NLZUL|Zuidland
NL|NLZUT|Zutphen
NL|NLZVG|Zevenbergen
NL|NLZWI|Zwijndrecht, NL
NL|NLZWN|Zwinderen
NL|NLZWS|Zwartsluis
NO|NOAAA|A i Lofoten
NO|NOAAF|Afjord
NO|NOAAN|Ardal
NO|NOAAV|Alvik
NO|NOABE|Abelnes
NO|NOABV|Abelvar
NO|NOADN|Andenes
NO|NOADY|Andoy
NO|NOAES|Alesund
NO|NOAFS|Anfinnsletta
NO|NOAFT|Agnefest
NO|NOAGD|Agdenes
NO|NOAGK|Agskardet
NO|NOAGO|Agotnes
NO|NOAHM|Aheim
NO|NOAKK|Akkarfjord
NO|NOAKM|Akrehamn
NO|NOALE|Alefjar
NO|NOALF|Alta
NO|NOALS|Alstahaug
NO|NOALV|Alvika
NO|NOAND|Andalsnes
NO|NOANN|Sannidal
NO|NOANS|Ansnes
NO|NOARD|Ardalstangen
NO|NOARE|Arendal
NO|NOARF|Arnafjord
NO|NOARH|Ardal - Hjelmeland
NO|NOARM|Arnoyhamn
NO|NOASH|Austrheim
NO|NOASL|Askvoll
NO|NOASV|Austevoll
NO|NOASY|Askoy
NO|NOATA|Atangen
NO|NOATL|Atloy
NO|NOAUE|Aure
NO|NOAUK|Aukra
NO|NOAUL|Aurland
NO|NOAUS|Austvika
NO|NOAVA|Avaldsnes
NO|NOAVE|Averoy
NO|NOBAF|Balsfjord
NO|NOBAL|Baly
NO|NOBAM|Bamble
NO|NOBAR|Barum
NO|NOBEJ|Beiarn
NO|NOBEL|Bellvika
NO|NOBER|Berg
NO|NOBFJ|Bergsfjord
NO|NOBGN|Bergneset
NO|NOBGO|Bergen
NO|NOBIN|Bindal
NO|NOBIS|Bismo
NO|NOBJD|Bjordal
NO|NOBJF|Batsfjord
NO|NOBJU|Bjugn
NO|NOBJX|Bjorkas
NO|NOBJY|Bjarkoy
NO|NOBKD|Brakstad
NO|NOBKS|Brekstad
NO|NOBKV|Bjerkvik
NO|NOBLK|Bleik
NO|NOBLL|Ballangen
NO|NOBLO|Blokken
NO|NOBLS|Balestrand
NO|NOBLV|Blomvag
NO|NOBNN|Bronnoysund
NO|NOBOE|Boneset - Karmoy
NO|NOBOG|Bogen
NO|NOBOK|Bokn
NO|NOBOM|Bomlo
NO|NOBON|Bognes
NO|NOBOO|Bodo
NO|NOBOS|Borkenes
NO|NOBOV|Bovagen - Radoy
NO|NOBRE|Bremanger
NO|NOBRH|Brensholmen
NO|NOBRN|Brandasund
NO|NOBRO|Bronnoy
NO|NOBRR|Borre
NO|NOBRV|Brattvag
NO|NOBSD|Ballstad
NO|NOBSF|Brandsfjord
NO|NOBTH|Botnhamn
NO|NOBTN|Botnaneset - Flora
NO|NOBTS|Brettesnes
NO|NOBUF|Burfjord
NO|NOBUG|Bugoynes
NO|NOBUV|Buvika
NO|NOBVB|Breivikbotn
NO|NOBVG|Berlevag
NO|NOBVK|Brevik
NO|NOBVR|Breiviga
NO|NOBYN|Byggnes - Karmoy
NO|NOBYR|Byrknesoy
NO|NOBYS|Bygstad
NO|NODBY|Nordby
NO|NODDY|Espenesbogen
NO|NODER|Sperrebotn
NO|NODFJ|Dafjord
NO|NODIM|Dimmelsvik
NO|NODIR|Dirdal
NO|NODJU|Djupvik, NO
NO|NODOL|Dolmoy
NO|NODON|Donna
NO|NODRG|Drag
NO|NODRK|Drobak
NO|NODRM|Drammen
NO|NODSF|Dale, NO
NO|NODSN|Nannestad
NO|NODUS|Dusavik
NO|NODYD|Dyrstad
NO|NODYL|Dyroyhamn
NO|NODYR|Dyrvik
NO|NODYY|Dyroy
NO|NOEDD|Eidsdal
NO|NOEDE|Eide
NO|NOEDF|Eidfjord
NO|NOEDS|Eide Sotra
NO|NOEDT|Eidet
NO|NOEGD|Eigersund
NO|NOEGE|Egersund
NO|NOEGG|Eggesbones
NO|NOEID|Eid
NO|NOEIF|Eidangerfjorden
NO|NOEIK|Eikefjord
NO|NOEIL|Eidslandet
NO|NOEKF|Eikefet
NO|NOELL|Ellingsoy
NO|NOELN|Elnesvagen
NO|NOELO|Eikelandsosen
NO|NOENG|Engene
NO|NOERF|Erfjord - Suldal
NO|NOESP|Espevik
NO|NOETN|Etne
NO|NOEVT|Evenestangen
NO|NOEVV|Eivindvik
NO|NOEYD|Eydehavn
NO|NOFAN|Farsund
NO|NOFAU|Fauske
NO|NOFAX|Fagerstrand
NO|NOFBL|Fiskebol
NO|NOFDE|Forde
NO|NOFED|Fedje
NO|NOFFB|Finnfjordbotn
NO|NOFFD|Flekkefjord
NO|NOFIN|Finneidfjord
NO|NOFIT|Fitjar
NO|NOFJA|Fjaler
NO|NOFJE|Fjell
NO|NOFJL|Fjelldal
NO|NOFKG|Frekhaug
NO|NOFKS|Flakstad
NO|NOFLA|Flam
NO|NOFLM|Flem
NO|NOFLO|Florvag
NO|NOFLR|Flora
NO|NOFLT|Flatanger
NO|NOFLY|Flatoy
NO|NOFND|Finneid
NO|NOFNE|Finnsnes
NO|NOFNN|Fonnes
NO|NOFNS|Fornes
NO|NOFNY|Finnoy
NO|NOFOA|Froan
NO|NOFOI|Fossing
NO|NOFOL|Follafoss
NO|NOFON|Foroy
NO|NOFOR|Forsand
NO|NOFOS|Fosnavag
NO|NOFRA|Froya
NO|NOFRE|Fraena
NO|NOFRJ|Frei
NO|NOFRK|Fredrikstad
NO|NOFRN|Frogn
NO|NOFRO|Floro
NO|NOFRS|Forus
NO|NOFRT|Frosta
NO|NOFSD|Fjellstrand
NO|NOFSK|Fiskabygd - Vanylven
NO|NOFSL|Forsol
NO|NOFSN|Fosnes
NO|NOFST|Fiskarstrand
NO|NOFSV|Festvag
NO|NOFUS|Fusa
NO|NOFYS|Fjarland
NO|NOGAM|Gamvik
NO|NOGAU|Gaular
NO|NOGHV|Gunhildvagen
NO|NOGIK|Gismarvik
NO|NOGIL|Gildeskal
NO|NOGIS|Giske
NO|NOGJD|Gjosundet
NO|NOGJM|Gjemnes
NO|NOGJS|Gjesdal
NO|NOGJV|Gjesvar
NO|NOGLO|Glomfjord
NO|NOGLP|Gloppen
NO|NOGOO|Godoya
NO|NOGOT|Grotavar
NO|NOGPN|Gaupne
NO|NOGRD|Gravdal
NO|NOGRF|Grovfjord
NO|NOGRP|Grip
NO|NOGRS|Grytestranda
NO|NOGRT|Gratangen
NO|NOGRV|Granvin
NO|NOGRY|Gryllefjord
NO|NOGTD|Grimstad
NO|NOGUD|Gudvangen
NO|NOGUL|Gulen
NO|NOGUR|Gursken
NO|NOGUT|Gutvik
NO|NOHAA|Ha
NO|NOHAD|Hadsel
NO|NOHAE|Hansnes
NO|NOHAL|Halden
NO|NOHAN|Halvorshavn
NO|NOHAR|Haram
NO|NOHAU|Haugesund
NO|NOHAV|Havoysund
NO|NOHAZ|Halsnoy
NO|NOHBT|Hamnbukt - Porsanger
NO|NOHEF|Herfjord
NO|NOHEK|Hekkelstrand
NO|NOHEL|Hellvik
NO|NOHEM|Haeimsvika
NO|NOHEN|Henningsvar
NO|NOHER|Hermansverk
NO|NOHES|Hestvika
NO|NOHET|Heroysundet
NO|NOHEV|Helligvar
NO|NOHEY|Heroy, NO
NO|NOHFL|Hammerfall
NO|NOHFT|Hammerfest
NO|NOHGR|Hegreneset
NO|NOHHA|Hufthammar
NO|NOHIT|Hitra
NO|NOHJJ|Hjelset
NO|NOHJL|Hjelmeland
NO|NOHJO|Hjorungavag
NO|NOHKR|Helle - Kragero
NO|NOHLB|Hoylandsbygda
NO|NOHLE|Helle - Forsand
NO|NOHLL|Hollen
NO|NOHLS|Halsa
NO|NOHME|Hemne
NO|NOHMS|Hemnes
NO|NOHMV|Hummelvik
NO|NOHMY|Hamaroy
NO|NOHNE|Hemnesberget
NO|NOHOA|Holla
NO|NOHOF|Hof
NO|NOHOG|Hogset
NO|NOHOK|Hommelvik
NO|NOHOL|Holmestrand
NO|NOHOO|Horsoy
NO|NOHOR|Horten
NO|NOHOT|Hanoytangen
NO|NOHOY|Husoy - Tonsberg
NO|NOHRD|Harstad
NO|NOHRI|Hareid
NO|NOHRO|Heroy, NO HRO
NO|NOHRR|Herre
NO|NOHRS|Haroysundet
NO|NOHRV|Hordvik
NO|NOHRY|Heroya
NO|NOHSA|Halsa Meloy
NO|NOHSL|Hovland
NO|NOHSO|Husoy - Karmoy
NO|NOHSS|Husoy - Lenvik
NO|NOHSV|Hausvikstrand
NO|NOHSY|Hellesylt
NO|NOHUD|Hundeidvika
NO|NOHUR|Hurum
NO|NOHUS|Husnes
NO|NOHVA|Hvaler
NO|NOHVG|Honningsvag
NO|NOHVI|Havik
NO|NOHVK|Hasvik
NO|NOHVS|Hvasser
NO|NOHYL|Hyllestad
NO|NOHYR|Hoyanger
NO|NOIBE|Ibestad
NO|NOIDR|Inndyr
NO|NOIGE|Igeroy
NO|NOIGL|Iglandsvik
NO|NOIKA|Vikan
NO|NOIKR|Ikornnes
NO|NOIND|Inderoy
NO|NOINN|Innhavet
NO|NOINV|Innvik
NO|NOISY|Ingoy
NO|NOJAN|Jakobsnes
NO|NOJEL|Jelsa, NO
NO|NOJON|Jondal
NO|NOJOS|Jossingfjord
NO|NOJOV|Jovik
NO|NOJOY|Jarlsoy
NO|NOKAB|Kabelvag
NO|NOKAF|Kafjord
NO|NOKAH|Karvikhamn
NO|NOKAN|Kalvneset
NO|NOKAR|Karsto
NO|NOKAY|Karlsoy
NO|NOKBV|Kobbvagen
NO|NOKDF|Kaldfjord
NO|NOKDL|Kvanndal
NO|NOKGF|Kongsfjord
NO|NOKIA|Kvithylla
NO|NOKIL|Kilvik
NO|NOKIR|Kirkehamn
NO|NOKIV|Kinsarvik
NO|NOKJB|Kjorebonn
NO|NOKJE|Kjerringoy
NO|NOKJF|Kjollefjord
NO|NOKJK|Kjopsvik
NO|NOKKK|Kvelde
NO|NOKKN|Kirkenes
NO|NOKLD|Kolvereid
NO|NOKLE|Kleppesto
NO|NOKMN|Karhamn
NO|NOKMO|Kambo
NO|NOKMS|Kjopmannskjar
NO|NOKMY|Karmoy
NO|NOKOL|Kollsnes Ost
NO|NOKON|Kollsnes
NO|NOKOP|Kopervik
NO|NOKPG|Kaupanger
NO|NOKRA|Kragero
NO|NOKRS|Kristiansand
NO|NOKRV|Knarrevik
NO|NOKSU|Kristiansund
NO|NOKSY|Kvitsoy
NO|NOKUV|Kuvika
NO|NOKVF|Kvafjord, NO
NO|NOKVG|Kalvag
NO|NOKVH|Kvinnherad
NO|NOKVL|Kristoffervalen
NO|NOKVM|Kvam
NO|NOKVN|Kvanangen
NO|NOKVR|Kvafjord, NO KVR
NO|NOKVS|Kvalsund
NO|NOKVV|Kvalvika
NO|NOKYR|Kyrksaterora
NO|NOLAD|Langesund
NO|NOLAG|Langevag
NO|NOLAN|Langevag - Sula
NO|NOLAO|Langoya
NO|NOLAR|Larvik
NO|NOLAS|Lenangen Sondre
NO|NOLAV|Lavangen
NO|NOLAY|Lenangsoyra
NO|NOLDS|Lindesnes
NO|NOLEA|Leirvik i Hyllestad
NO|NOLEB|Lebesby
NO|NOLEF|Leirfjord
NO|NOLEK|Leikanger
NO|NOLEP|Leirpollen
NO|NOLES|Lenvik
NO|NOLEV|Levanger
NO|NOLFF|Listraumen
NO|NOLGS|Langstein
NO|NOLIA|Liavag
NO|NOLID|Liland
NO|NOLIE|Lier, NO
NO|NOLIL|Lillesand
NO|NOLIN|Lindas
NO|NOLIT|Litangen
NO|NOLKA|Leka
NO|NOLKN|Leknes
NO|NOLKV|Leksvik
NO|NOLNE|Leines
NO|NOLOD|Lodingen
NO|NOLOE|Loen
NO|NOLON|Lonevag
NO|NOLOP|Loppa
NO|NOLOV|Lovund
NO|NOLRA|Lura
NO|NOLRD|Lardal
NO|NOLRE|Lessremman
NO|NOLRI|Leirvik
NO|NOLRK|Larkollen
NO|NOLSU|Lysoysund
NO|NOLUL|Lutelandet
NO|NOLUR|Luroy
NO|NOLUS|Luster
NO|NOLVG|Laksevag
NO|NOLVK|Laukvik
NO|NOLYD|Lyngseidet
NO|NOLYF|Lysebotn
NO|NOLYN|Lyngen
NO|NOLYS|Lysaker
NO|NOMAH|Maurholen
NO|NOMAK|Malvik
NO|NOMAN|Mandal
NO|NOMAT|Matre - Masfjorden
NO|NOMAU|Mausund
NO|NOMAV|Malselv
NO|NOMAY|Maloy
NO|NOMEH|Mehamn
NO|NOMEL|Melbu
NO|NOMEN|Menstad
NO|NOMEV|Melsomvik
NO|NOMEY|Meloy
NO|NOMGR|Manger
NO|NOMID|Midsund
NO|NOMIS|Misvar
NO|NOMIT|Misten
NO|NOMJF|Mosjoen
NO|NOMLD|Meland
NO|NOMLK|Melkoya
NO|NOMLM|Malm
NO|NOMLS|Melhus
NO|NOMLT|Moldtustranda
NO|NOMOB|Mongstadbase
NO|NOMOD|Modalen
NO|NOMOL|Molde
NO|NOMON|Mongstad
NO|NOMOR|Morsvikbotn
NO|NOMOS|Mosterhamn
NO|NOMOV|Molstrevag
NO|NOMQN|Mo i Rana
NO|NOMRV|Muruvika
NO|NOMSD|Mjolstadneset
NO|NOMSF|Masfjorden
NO|NOMSK|Moskenes
NO|NOMSS|Moss
NO|NOMSV|Mosvik
NO|NOMSY|Masoy
NO|NOMVV|Mjolkevikvarden
NO|NOMYO|Myre-Oksnes
NO|NONAU|Naustdal
NO|NONEO|Nesodden
NO|NONEV|Nevlunghamn
NO|NONFD|Nordfjordeid
NO|NONFO|Nordfosen
NO|NONHS|Norheimsund
NO|NONIA|Hammarvika - Froya
NO|NONKB|Nordkjosbotn
NO|NONOD|Norddal
NO|NONOK|Nordkapp
NO|NONOL|Nordlenangen
NO|NONOM|Nordmela
NO|NONOR|Nordreisa
NO|NONRY|Naroy
NO|NONSB|Nesseby
NO|NONSF|Nordskaget - Froya
NO|NONSN|Nesna
NO|NONST|Nesset
NO|NONTY|Notteroy
NO|NONVK|Narvik
NO|NONYE|Nyelv
NO|NONYH|Nyhamna
NO|NONZC|Larsnes
NO|NONZL|Glesvar
NO|NONZY|Tromsdalen
NO|NOODD|Odda
NO|NOOKF|Oksfjord
NO|NOOKS|Oksnes
NO|NOOLA|Orland
NO|NOOLD|Olden
NO|NOOLL|Olderdalen
NO|NOOLN|Olen, NO
NO|NOOLR|Oldervik
NO|NOOLT|Frafjord
NO|NOOLV|Olve
NO|NOOMA|Omastranda
NO|NOOMB|Ombo
NO|NOOOS|Os
NO|NOOPG|Oppegard
NO|NOORD|Orkdal
NO|NOORK|Orkanger
NO|NOORS|Orsta
NO|NOORV|Ortnevik
NO|NOOSE|Osnes - Vindafjord
NO|NOOSG|Orskog
NO|NOOSL|Oslo
NO|NOOSN|Osen
NO|NOOST|Osteroy
NO|NOOSY|Namsos
NO|NOOTA|Ottersoya
NO|NOOTO|Ottersoy
NO|NOOYB|Bogoy
NO|NOOYG|Oygarden
NO|NOPAR|Porsanger
NO|NOPOR|Porsgrunn
NO|NORAD|Rade
NO|NORAF|Rafnes
NO|NORAM|Ramsund
NO|NORAU|Rauma
NO|NORAY|Radoy
NO|NORBV|Raudbergvika
NO|NORDB|Randaberg
NO|NORDY|Rodoy
NO|NOREE|Re
NO|NOREK|Rekefjord
NO|NOREN|Rennesoy
NO|NOREP|Repparfjord
NO|NORES|Raunes - Vindafjord
NO|NORET|Rost
NO|NORFJ|Reinfjord
NO|NORIS|Risor
NO|NORIV|Risavika
NO|NORMB|Ramberg
NO|NORMV|Ramsvika
NO|NORNA|Rana
NO|NOROA|Roan
NO|NOROG|Rognan
NO|NOROM|Gjerdsvika
NO|NOROV|Rovde
NO|NOROY|Snaroya
NO|NORPV|Repvag
NO|NORSD|Raudsand
NO|NORSH|Risoyhamn
NO|NORSS|Rissa
NO|NORTL|Rutledal
NO|NORUB|Rubbestadneset
NO|NORUN|Runde
NO|NORVK|Rorvik
NO|NORYF|Rypefjord
NO|NOSAA|Skaland
NO|NOSAC|Salangsverket
NO|NOSAF|Sandeid
NO|NOSAG|Vormedal
NO|NOSAI|Sandviksberget
NO|NOSAK|Stakkvik
NO|NOSAL|Salangen
NO|NOSAM|Samnanger
NO|NOSAN|Skaun
NO|NOSAS|Sandnes
NO|NOSAT|Salten
NO|NOSAU|Sauda
NO|NOSAX|Sand, NO
NO|NOSAY|Sandoya
NO|NOSBA|Stord base
NO|NOSBT|Botn - Sandnessjoen
NO|NOSBU|Salsbruket
NO|NOSDI|Sandvika
NO|NOSDL|Saltdal
NO|NOSDT|Stadlandet
NO|NOSDZ|Stordal
NO|NOSEI|Skanevik
NO|NOSEJ|Seljeli
NO|NOSEV|Selva
NO|NOSGJ|Straumsgjerde
NO|NOSGT|Skorgeneset
NO|NOSHT|Stanghelle
NO|NOSID|Savareid
NO|NOSIH|Siholmen
NO|NOSIP|Skipavik - Gulen
NO|NOSIS|Sunde
NO|NOSJE|Selje
NO|NOSJH|Senjahopen
NO|NOSJO|Sjoholt
NO|NOSJU|Sjursoja/Oslo
NO|NOSJV|Sjovegan
NO|NOSKB|Skibotn
NO|NOSKE|Skien
NO|NOSKF|Skiftun
NO|NOSKH|Skjarhalden
NO|NOSKI|Skjerkoya
NO|NOSKK|Stokksund
NO|NOSKL|Skanland
NO|NOSKN|Stokmarknes
NO|NOSKO|Skodje
NO|NOSKU|Skudeneshavn
NO|NOSKV|Skalevik
NO|NOSKX|Skogn
NO|NOSKY|Skjervoy
NO|NOSKZ|Skarsvag
NO|NOSLD|Solund
NO|NOSLG|Slagentangen
NO|NOSLH|Salthella
NO|NOSLM|Slemmestad
NO|NOSLN|Skjolden
NO|NOSLV|Slovag
NO|NOSLX|Sortland
NO|NOSMN|Somna
NO|NOSMO|Smola
NO|NOSND|Sund, NO
NO|NOSNE|Sogne
NO|NOSNF|Snefjord
NO|NOSNI|Snillfjord
NO|NOSNL|Standal
NO|NOSNS|Steinesjoen
NO|NOSNV|Snekkevik
NO|NOSOF|Sorfold
NO|NOSOG|Sogndal
NO|NOSOJ|Sorkjosen
NO|NOSOK|Sokndal
NO|NOSOR|Sorarnoy
NO|NOSOS|Svolvar Osan
NO|NOSOV|Sovik
NO|NOSOY|Storoya
NO|NOSPG|Sarpsborg
NO|NOSPK|Skipavik
NO|NOSPV|Spjelkavik
NO|NOSRA|Sorreisa
NO|NOSRD|Sigerfjord
NO|NOSRH|Skarholmen
NO|NOSRK|Skrolsvik
NO|NOSRM|Straumsnes
NO|NOSRN|Stranda
NO|NOSRO|Skrova
NO|NOSRP|Stord
NO|NOSRS|Storesund
NO|NOSRV|Sirevag
NO|NOSRX|Sotra
NO|NOSSJ|Sandnessjoen
NO|NOSSO|Straumsjoen
NO|NOSSS|Sistranda
NO|NOSTA|Stathelle
NO|NOSTB|Storebo
NO|NOSTD|Strand, NO
NO|NOSTE|Steinkjer
NO|NOSTF|Storfjord
NO|NOSTG|Steigen
NO|NOSTH|Steinshamn
NO|NOSTI|Steinvig
NO|NOSTJ|Stjordal
NO|NOSTK|Stokke
NO|NOSTO|Stokkvagen
NO|NOSTR|Stryn
NO|NOSTU|Stura
NO|NOSTV|Stavern
NO|NOSTX|Sto
NO|NOSTY|Stjernoya
NO|NOSTZ|Stranda - Froya
NO|NOSUA|Sula
NO|NOSUL|Suldal
NO|NOSUN|Sunndalsora
NO|NOSUR|Surnadal
NO|NOSUS|Susort
NO|NOSUZ|Stamsund
NO|NOSVB|Svartebukt
NO|NOSVE|Svelgen
NO|NOSVG|Stavanger
NO|NOSVI|Ornes
NO|NOSVJ|Svolvar
NO|NOSVL|Savlandsvik
NO|NOSVO|Sveio
NO|NOSVR|Sorvar
NO|NOSVT|Stavneset - Rissa
NO|NOSVV|Svelvik
NO|NOSYK|Sykkylven
NO|NOT8N|Oteren
NO|NOTAA|Tana
NO|NOTAE|Tananger
NO|NOTAL|Talavag
NO|NOTAU|Tau
NO|NOTAV|Torangsvag
NO|NOTBO|Tjeldbergodden
NO|NOTIN|Tingvoll
NO|NOTJL|Tjotta
NO|NOTJO|Tjome
NO|NOTJR|Tjorvag
NO|NOTJS|Tjeldsund
NO|NOTJU|Torjulvagen
NO|NOTMV|Tromvik
NO|NOTNN|Tonnes
NO|NOTOF|Tofte - Hurum
NO|NOTOM|Tomrefjord
NO|NOTON|Tonsberg
NO|NOTOR|Torsken
NO|NOTOS|Tromso
NO|NOTOV|Tovik
NO|NOTOY|Thoroya
NO|NOTRD|Trondheim
NO|NOTRF|Sandefjord
NO|NOTRN|Trana
NO|NOTRO|Trollasen
NO|NOTRY|Tranoy
NO|NOTSB|Tyssebotn
NO|NOTSX|Tyssedal
NO|NOTUF|Tufjorden
NO|NOTUS|Tustna
NO|NOTVA|Torsvag
NO|NOTVE|Tvedestrand
NO|NOTVI|Torvika
NO|NOTYF|Tysfjord
NO|NOTYN|Tysnes
NO|NOTYT|Tytebarvika
NO|NOTYV|Tysvar
NO|NOUBO|Uloybukt
NO|NOULE|Ulstein
NO|NOULL|Ullensvang
NO|NOULS|Ulsteinvik
NO|NOUME|Straume
NO|NOUND|Sund - Karmoy
NO|NOUSD|Uskedalen
NO|NOUTG|Utgardskilen
NO|NOUTH|Uthaug
NO|NOUTN|Utne
NO|NOUTS|Utsira
NO|NOUTV|Utvorda
NO|NOUVK|Ulvik
NO|NOVAD|Valldal
NO|NOVAE|Valsneset
NO|NOVAG|Valevag
NO|NOVAK|Vaksdal
NO|NOVAL|Valloy
NO|NOVAN|Vanvikan-Leksvik
NO|NOVAO|Vardo
NO|NOVAY|Vanylven
NO|NOVBE|Valberg, NO
NO|NOVDA|Volda
NO|NOVDL|Vistdal
NO|NOVDS|Vadso
NO|NOVEF|Vefsn
NO|NOVEG|Vega
NO|NOVEO|Vengsoy
NO|NOVER|Verdal
NO|NOVEV|Vevelstad
NO|NOVEY|Varoy
NO|NOVGN|Vagan
NO|NOVGY|Vagsoy
NO|NOVHM|Vadheim
NO|NOVHN|Vikholmen
NO|NOVIF|Vindafjord
NO|NOVIL|Vikedal
NO|NOVIS|Vik - Sogn
NO|NOVKK|Vikkilen
NO|NOVKN|Vikna
NO|NOVLL|Voll
NO|NOVLS|Vallersund
NO|NOVMD|Vedavagen
NO|NOVNJ|Vinjeora
NO|NOVNN|Vannavalen
NO|NOVNS|Vingsand
NO|NOVOH|Vagaholmen
NO|NOVRR|Verran
NO|NOVSM|Vikan - Smola
NO|NOVSN|Visnes - Eide
NO|NOVST|Vestnes
NO|NOVTL|Vartdal
NO|NOVTS|Vats
NO|NOVVG|Vagsvag
NO|NOVVY|Vestvagoy
NO|NOYTO|Ytroy
NO|NOZNJ|Nusfjord
NP|NPLLU|Nawalparasi
NR|NRINU|Nauru Island
NU|NUALO|Alofi
NU|NUIUE|Niue Island
NZ|NZAKA|Akaroa
NZ|NZAKL|Auckland
NZ|NZBLU|Bluff
NZ|NZBUW|Burnham Wharf
NZ|NZCSA|Chelsea, NZ
NZ|NZDEV|Devonport, NZ
NZ|NZDPC|Deep Cove
NZ|NZGIS|Gisborne
NZ|NZGLE|Glenavy
NZ|NZGMN|Greymouth
NZ|NZHMB|Tamaki
NZ|NZKAU|Kauri Point
NZ|NZKBZ|Kaikoura
NZ|NZLYT|Lyttelton
NZ|NZMAB|Matiatia Bay
NZ|NZMAP|Marsden Point
NZ|NZMFN|Milford Sound
NZ|NZNPE|Napier
NZ|NZNPL|New Plymouth
NZ|NZNSN|Nelson, NZ
NZ|NZOLT|Rolleston
NZ|NZONE|Onehunga (Manukau Harbour)
NZ|NZOPX|Opua
NZ|NZORR|Otago Harbour
NZ|NZOTT|Otematata
NZ|NZPCN|Picton, NZ
NZ|NZPOE|Port Chalmers
NZ|NZPON|Port Nelson, NZ
NZ|NZPOR|Portland, NZ
NZ|NZRAV|Ravensbourne
NZ|NZRUS|Russel
NZ|NZSEA|Seaview, NZ
NZ|NZSHB|Shelly Bay
NZ|NZTAK|Takapuna
NZ|NZTHH|Taharoa
NZ|NZTIU|Timaru
NZ|NZTKH|Tarakohe
NZ|NZTRG|Tauranga
NZ|NZTRY|Tryphena
NZ|NZTWI|Tiwai Point-Bluff Port
NZ|NZWAG|Wanganui
NZ|NZWHN|Whangaparapara
NZ|NZWHR|Whangaroa
NZ|NZWKE|Waiheke Island
NZ|NZWLG|Wellington, NZ
NZ|NZWRE|Whangarei
NZ|NZWSZ|Westport, NZ
NZ|NZWTG|Waitangi
OM|OMDQM|Duqm
OM|OMFAH|Fahal
OM|OMMCT|Muscat
OM|OMMFH|Mina' al Fahl
OM|OMMNH|Al Mudayq
OM|OMMUT|Muthra
OM|OMOFC|Sur
OM|OMOPQ|Port Qaboos
OM|OMQAL|Qalhat
OM|OMQUO|Quoin Island
OM|OMRAY|Raysut
OM|OMSHI|Shinas
OM|OMSLL|Salalah
OM|OMSOH|Sohar
OM|OMSTQ|Mina Sultan Qaboos, Muscat
OM|OMSUL|Port Sultan
OM|OMSUW|Al-Suwaiq
PA|PAACO|Ancon, PA
PA|PAAGD|Aguadulce
PA|PAAML|Puerto Armuelles
PA|PABAY|Bayano
PA|PABCC|Boca Chica, PA
PA|PABLB|Balboa, PA
PA|PABOC|Bocas del Toro
PA|PACHA|Charco Azul
PA|PACHG|Chiriqui Grande
PA|PACTB|Cristobal
PA|PACTD|Chitre
PA|PACZZ|Canazas
PA|PAELE|El Real
PA|PAG8L|Gualaca
PA|PAGBA|Gamboa
PA|PAGDE|Rio Grande, PA
PA|PAGTN|Gatun
PA|PAHER|Herrera
PA|PAMEL|Melones
PA|PAMFS|Miraflores
PA|PAMIT|Manzanillo, PA
PA|PAMNP|Las Minas
PA|PAONX|Colon, PA
PA|PAPAI|Paraiso
PA|PAPAM|Almirante
PA|PAPAY|Payardi
PA|PAPBE|Portobelo
PA|PAPBM|Bahia Las Minas
PA|PAPCA|Puerto Caimito
PA|PAPED|Pedregal
PA|PAPES|Pese
PA|PAPLP|La Palma
PA|PAPTY|Panama, Ciudad de
PA|PAROD|Rodman
PA|PASCL|Santa Clara, PA
PA|PATBG|Taboguilla
PA|PATOC|Tocumen
PA|PAVAC|Vacamonte
PE|PEANC|Ancon, PE
PE|PEATI|Atico
PE|PEBAR|San Bartolo
PE|PECAB|Cabo Blanco, PE
PE|PECHM|Chimbote
PE|PECHY|Chancay
PE|PECLL|Callao
PE|PECON|Conchan
PE|PEEEN|Eten
PE|PEGSM|General San Martin
PE|PEHCO|Huacho
PE|PEHUY|Huarmey
PE|PEILQ|Ilo
PE|PEIQT|Iquitos
PE|PELAG|Lagunas
PE|PELIM|Lima
PE|PELOB|Lobitos
PE|PELOO|Los Organos
PE|PELPP|La Pampilla
PE|PEMLQ|Mollendo
PE|PEMRI|Matarani
PE|PENGS|Negritos
PE|PEPAC|Pacasmayo
PE|PEPAI|Paita
PE|PEPAM|Paramonga
PE|PEPCH|Puerto Chicama
PE|PEPCL|Pucallpa
PE|PEPCS|Pucusana
PE|PEPEM|Puerto Maldonado
PE|PEPIO|Pisco
PE|PEPLO|Punta Lobitos
PE|PEPMC|Pampa Melchorita
PE|PEPMT|Pimentel
PE|PEPUB|Bayovar
PE|PEPUN|Puno
PE|PESJA|San Juan, PE
PE|PESNX|San Nicolas
PE|PESUP|Supe
PE|PESVY|Salaverry
PE|PETAG|Tambo Grande
PE|PETDM|Tambo de Mora
PE|PETRU|Trujillo, PE
PE|PETYL|Talara
PE|PEYMS|Yurimaguas
PF|PFAHU|Ahurei
PF|PFAUT|Auti
PF|PFBOB|Bora Bora
PF|PFFAT|Fatu Hiva
PF|PFHHT|Hereheretue
PF|PFHIT|Hitia'a
PF|PFIKI|Ikitake
PF|PFMOE|Moerai
PF|PFNHV|Nuku Hiva
PF|PFOTP|Otepa
PF|PFPPT|Papeete
PF|PFRFP|Raiatea
PF|PFRVV|Raivavae
PF|PFTAI|Taiohae
PF|PFTUP|Niau
PF|PFVAI|Vaitape
PG|PGABW|Abau
PG|PGAHO|Ahioma
PG|PGAIA|Aiambak
PG|PGAKI|Akinum
PG|PGALC|Alcester Island
PG|PGAMI|Amio
PG|PGANB|Anewa Bay
PG|PGATN|Namatanai
PG|PGBNA|Buna
PG|PGBOI|Boigu Island
PG|PGBOR|Boroko
PG|PGBUA|Buka
PG|PGCAU|Caution Bay
PG|PGCFG|Conflict Group
PG|PGDAU|Daru
PG|PGDBL|Deboyne Lagoon
PG|PGFIN|Finschhafen
PG|PGFUB|Fulleborn
PG|PGGAW|Gawa Island
PG|PGGEI|Green Islands
PG|PGGIL|Gilau
PG|PGGMI|Gasmata Island
PG|PGGUR|Alotau
PG|PGHKN|Hoskins
PG|PGKAI|Kaibola
PG|PGKIE|Kieta
PG|PGKIM|Kimbe
PG|PGKLO|Kalo
PG|PGKMA|Kerema
PG|PGKOP|Kopi
PG|PGKPP|Kakapo
PG|PGKRK|Kairuku
PG|PGKRX|Karkar Is
PG|PGKUL|Kumul
PG|PGKVG|Kavieng
PG|PGLAE|Lae
PG|PGLAK|Lakuramau
PG|PGLAM|Lambom Island
PG|PGLDT|Londolovit
PG|PGLLA|Laughlan Atoll
PG|PGLNV|Lihir Island
PG|PGLOL|Loloho
PG|PGLOM|Lombrum
PG|PGLOR|Lorengau, Manus Island
PG|PGMAG|Madang
PG|PGMAM|Manam Island
PG|PGMIE|Mielelek
PG|PGMIS|Misima Island
PG|PGMTK|Motukea Island
PG|PGNAP|Napa Napa
PG|PGPDO|Pondo Harbour
PG|PGPOM|Port Moresby
PG|PGRAB|Rabaul
PG|PGRAM|Rambutyo Island
PG|PGRKU|Yule Island
PG|PGRNR|Robinson River
PG|PGROR|Orobay
PG|PGRVI|Russel Island
PG|PGSAI|Saibai
PG|PGSCH|Schauten
PG|PGSMU|Salamaua
PG|PGSOI|Sokar Island
PG|PGSPL|Sipul
PG|PGSQT|Samarai
PG|PGTAI|Tambutyo Island
PG|PGTAM|Tambanum
PG|PGTAU|Taugu Island
PG|PGTFI|Tufi
PG|PGTGL|Tagula
PG|PGTLW|Talasea
PG|PGTMI|Tami Island
PG|PGTOI|Tolokiwa Island
PG|PGULA|Ulamona
PG|PGUNG|Kiunga
PG|PGVAI|Vanimo
PG|PGVLA|Vailala
PG|PGWAT|Watabung
PG|PGWOK|Woodlark
PG|PGWWK|Wewak
PG|PGYEN|Yentchan
PH|PHABU|Abulug
PH|PHADL|Adlay/Bislig
PH|PHAHE|Aheron/Ozamis
PH|PHAJU|Ajuy
PH|PHALA|Alasang/Siain
PH|PHALB|Albuera
PH|PHALC|Alcoy
PH|PHALE|Aleran/Ozamis
PH|PHAMU|Amunitan/Aparri
PH|PHANA|Anakan/Masao
PH|PHANT|Antipolo
PH|PHAPR|Aparri, Luzon
PH|PHAQE|Hamtic
PH|PHARA|Aras Asan/Bislig
PH|PHAST|Astorga
PH|PHATI|Atimonan/Siain
PH|PHAYG|Ayungon
PH|PHBAB|Babato/Dadiangas
PH|PHBAC|Bacong
PH|PHBAG|Baguio
PH|PHBAI|Bais/Dumaguete
PH|PHBAL|Balaboe
PH|PHBAS|Basiauang/Dadiangas
PH|PHBAT|Batonbaton
PH|PHBAU|Bauan/Batangas
PH|PHBCD|Bacolod, Negros
PH|PHBCO|Bacon/Legaspi
PH|PHBCT|Isabela, Basilan
PH|PHBCU|Baculin/Mati
PH|PHBGC|Bagac
PH|PHBGI|Bagui Bay/San Fernando
PH|PHBGR|Bucar Grande/Suriagao
PH|PHBGS|Balingasag
PH|PHBGV|Borongan
PH|PHBIN|Binan
PH|PHBIY|Biyawa/Davao
PH|PHBLA|Balanga/Batan
PH|PHBLC|Balabac, Palawan
PH|PHBLG|Balogo/Batangas
PH|PHBLN|Balengan/Siain
PH|PHBLP|Bolos Point/Aparri
PH|PHBLT|Balintang/Puerto Princesa
PH|PHBLU|Balumo/Zamboanga
PH|PHBNG|Bauang
PH|PHBNQ|Baganga/Mati
PH|PHBNW|Banawan/Dadiangas
PH|PHBOA|Boac, Marinduque
PH|PHBOG|Bogo
PH|PHBOR|Boracay
PH|PHBOS|Boston/Davao
PH|PHBPH|Bislig, Mindanao
PH|PHBQA|Baler/Siain
PH|PHBRB|Barobo/Bislig
PH|PHBRP|Brookes Point, Palawan
PH|PHBRT|Barton/Puerto Princesa
PH|PHBSO|Basco
PH|PHBSY|Basey/Catbalogan
PH|PHBTG|Batangas/Luzon
PH|PHBTN|Bataan, Mariveles
PH|PHBTS|Batarasa/Puerto Princesa
PH|PHBTY|Bantayon/San Jose
PH|PHBUD|Budbud/Davao
PH|PHBUG|Bugo
PH|PHBUL|Bulan, Luzon
PH|PHBUR|Burdeos, Polillo Isl
PH|PHBXU|Butuan Bay/Masao
PH|PHBYB|Baybay/Tacloban
PH|PHBYP|Bayang Point
PH|PHBYS|Bayabas/Bislig
PH|PHBYW|Bayawan/Dumaguete
PH|PHCAB|Cabugao Bay/Legaspi
PH|PHCAJ|Cajidiocan, Visayan Isl
PH|PHCAM|Camarines Norte/Jose Panganiban
PH|PHCAZ|Cadiz, PH
PH|PHCBO|Cotabato, Mindanao
PH|PHCBY|Calbayog, Samar
PH|PHCCG|Calag-Calag/Dumaguete
PH|PHCDB|Caldera Bay/Zamboanga
PH|PHCDN|Cagdianao
PH|PHCEB|Cebu
PH|PHCGG|Casiguran/Siain
PH|PHCGI|Corregidor Island
PH|PHCGM|Camiguin Island/Aparri
PH|PHCGP|Calug Point/Zamboanga
PH|PHCGT|Calaguitan/Tacloban
PH|PHCGY|Cagayan de Oro, Mindanao
PH|PHCLP|Calapan/Batangas
PH|PHCLV|Claveria/Aparri
PH|PHCML|Camalagawan/Aparri
PH|PHCMO|Currimao
PH|PHCNT|Cantilan/Surigao
PH|PHCNY|Canaybon/Catbalogan
PH|PHCPC|Capoocan
PH|PHCPL|Capalonga/Siain
PH|PHCRA|Carigara
PH|PHCRG|Caraga/Mati
PH|PHCSB|Casul Bay/Ozamis
PH|PHCSI|Culasi
PH|PHCST|Castanas
PH|PHCTB|Catamon Bay/Iloilo
PH|PHCTS|Catbalogan, Samar
PH|PHCUG|Calubian, Leyte
PH|PHCUJ|Culion
PH|PHCUN|Catanauan
PH|PHCUR|Curuan/Zamboanga
PH|PHCVE|Cavite, Luzon
PH|PHCWY|Calowayan/Catabalogan
PH|PHDCB|Dahikan Bay
PH|PHDDW|Dinadiawan/Aparri
PH|PHDGL|Dingalan/Siain
PH|PHDGT|Dumaguete
PH|PHDIC|Diculum/Zamboanga
PH|PHDID|Didadongan/Aparri
PH|PHDIO|Diotorin/Siain
PH|PHDIR|Dirgalan
PH|PHDIV|Divilacan/Aparri
PH|PHDNG|Dinagat Island/Surigao
PH|PHDNL|Dinalongan/Siain
PH|PHDNO|Danao
PH|PHDPL|Dipolog/Ozamis
PH|PHDPT|Diapitan/Siain
PH|PHDRB|Diaraboan/Siain
PH|PHDUL|Dulag
PH|PHDVO|Davao, Mindanao
PH|PHENI|El Nido/Puerto Princesa
PH|PHGAC|Gachitorena/Jose Panganiban
PH|PHGAS|Gasan
PH|PHGES|General Santos
PH|PHGGG|Gigaquit, Mindanao
PH|PHGGM|Gigmoto, Catanduanes
PH|PHGHE|Garcia Hernandez
PH|PHGHG|Guihulngan
PH|PHGIN|Gingoog/Masao
PH|PHGMS|Guimaras/Iloilo
PH|PHGNI|General Island/Bislig
PH|PHGUN|Guiuan
PH|PHHIJ|Hijo Wharf/Davao
PH|PHHIL|Hilongos
PH|PHHIM|Himamaylan, Negros
PH|PHHMH|Homonhon
PH|PHHNB|Hinobaan/Iloilo
PH|PHHNG|Hinigaran/Iloilo
PH|PHHNT|Hinatuan/Bislig
PH|PHHON|Hondagua/Siain
PH|PHHOO|Hook Bay/Siain
PH|PHHYB|Hagnava Bay
PH|PHIGN|Iligan, Mindanao
PH|PHILO|Iloilo, Panay
PH|PHINP|Inampulugan Island
PH|PHIPE|Ipil/Zamboanga
PH|PHIRN|Port Irene
PH|PHISL|Isabel
PH|PHJAG|Jagna
PH|PHJAS|Jasaan
PH|PHJNZ|Jimenez/Ozamis
PH|PHJOL|Jolo
PH|PHJPM|Jose Panganiban, Luzon
PH|PHKAR|Karomatan/Iligan
PH|PHKAS|Kabasalan/Zamboanga
PH|PHKAT|Katipunan/Ozamis
PH|PHKIA|Kiamba/Dadiangas
PH|PHKIL|Kilbay Point/Jose Panganiban
PH|PHKIN|Kinogitan/Iligan
PH|PHKIP|Kipit/Ozamis
PH|PHKIW|Kiwalan/Iligan
PH|PHKLM|Kalamansig
PH|PHKOL|Kolambugan/Iligan
PH|PHKUM|Kumalarang/Zamboanga
PH|PHLAB|Labason/Zamboanga
PH|PHLAC|La Carlota
PH|PHLAG|Lagonoy/Jose Panganiban
PH|PHLAM|Lamit Bay/Jose Panganiban
PH|PHLAN|Lanuza/Bislig
PH|PHLAO|Laoag, Luzon
PH|PHLAY|Lagondy River
PH|PHLBK|Lebak
PH|PHLEY|Leyte
PH|PHLGG|Lingig/Bislig
PH|PHLGP|Legaspi Apt, Luzon
PH|PHLGU|Laguna
PH|PHLIA|Lianga/Bislig
PH|PHLIB|Libjo/Surigao
PH|PHLIM|Limay/Bataan
PH|PHLIN|Lingayen, Luzon
PH|PHLNA|Larena
PH|PHLNK|Linik/Dadiangas
PH|PHLNO|Lunao
PH|PHLOM|Lomuyon/Dadiangas
PH|PHLOO|Looc Bay/San Jose
PH|PHLOP|Long Point/Puerto Princesa
PH|PHLPA|Lipa
PH|PHLPU|Lapu-Lapu, Cebu
PH|PHLPZ|La Paz/Iloilo
PH|PHLRP|La Rap/Jose Panganiban
PH|PHLUC|Lucanin
PH|PHLUG|Lugait
PH|PHLUM|Lumasal/Dadiangas
PH|PHLZB|Lazi
PH|PHMAB|Mabini, Mindanao
PH|PHMAC|Matho Cortez/Bislig
PH|PHMAD|Madaum/Davao
PH|PHMAI|Maitum/Dadiangas
PH|PHMAK|Makar/Dadiangas
PH|PHMAS|Masao
PH|PHMBT|Masbate
PH|PHMCD|Mercedes/Jose Panganiban
PH|PHMCJ|Macojalan/Ozamis
PH|PHMCO|Maco/Davao
PH|PHMDN|Medina
PH|PHMGA|Magalona/Iloilo
PH|PHMGB|Magueda Bay/Catbalogan
PH|PHMGD|Mabaguid
PH|PHMGG|Mangogoy/Bislig
PH|PHMGI|Mambagid
PH|PHMHT|Marihatag, Mindanao
PH|PHMIC|Misamis Or./Cagayan de Oro
PH|PHMIL|Milbuk/Dadiangas
PH|PHMIO|Misamis Occ./Ozamis
PH|PHMKC|Makati City
PH|PHMLB|Maluso, Basilan
PH|PHMLL|Malalag/Davao
PH|PHMLS|Magellanes/Masao
PH|PHMNI|Manicani
PH|PHMNL|Manila
PH|PHMNN|Manila North Harbour
PH|PHMNS|Manila South Harbour
PH|PHMNT|Muntinlupa City
PH|PHMNY|Manay/Mati
PH|PHMON|Monserrat/Mati
PH|PHMOR|Morong/Mariveles
PH|PHMSB|Malasugat Bay/Zamboanga
PH|PHMSC|Masinloc/Sual
PH|PHMSS|Mission/Aparri
PH|PHMSY|Manansalay/Batangas
PH|PHMTA|Matina Aplaya/Davao
PH|PHMTI|Makati
PH|PHMTP|Malatapay
PH|PHMUL|Mulanay/Siain
PH|PHMVS|Mariveles, Luzon
PH|PHMXI|Mati, Mindanao
PH|PHNAB|Nabulao Bay/Iloilo
PH|PHNAL|Nalungga/Iloilo
PH|PHNAP|Napsan/Puerto Princesa
PH|PHNAR|Naris Point/Puerto Princesa
PH|PHNAS|Nasipit/Masao
PH|PHNGH|Nagh
PH|PHNID|Nido Terminal
PH|PHNON|Nonoc/Surigao Del Norte
PH|PHNOP|Mactan Island Apt
PH|PHNTO|Nato
PH|PHNUG|Nasugbu, Luzon
PH|PHODI|Odiongan
PH|PHOLO|Olongapo
PH|PHOPO|Opol
PH|PHORA|Orayuita
PH|PHORC|Ormoc/Tacloban
PH|PHORL|Oroquieta
PH|PHORS|Oras
PH|PHOTE|Oteiza/Bislig
PH|PHOZC|Ozamis, Mindanao
PH|PHPAG|Pagadian/Zamboanga
PH|PHPAM|Pampanga
PH|PHPAN|Panabo
PH|PHPAS|Pasay, Luzon
PH|PHPBA|Port Barton/Palawan
PH|PHPCA|Panacosa/Puerto Princesa
PH|PHPCN|Panacan/Davao
PH|PHPDC|Polanco, Mindanao
PH|PHPDR|Pacio de Rozas/Batangas
PH|PHPGA|Puerto Galera
PH|PHPGB|Pagbilao
PH|PHPGT|Pangutaran/Jolo
PH|PHPHD|Port Holland
PH|PHPIN|Pinamalayan/Batangas
PH|PHPIS|Philippines
PH|PHPLA|Plaridel/Ozamis
PH|PHPLB|Palamit Bay/San Jose
PH|PHPLC|Polloc
PH|PHPLL|Polillo, Polillo Isl
PH|PHPLP|Palapag/San Jose
PH|PHPLW|Palawan/Ozamis
PH|PHPMT|Pamintayan/Zamboanga
PH|PHPNB|Panabutan/Zamboanga
PH|PHPNN|Paninirongan/Sanjose
PH|PHPNT|Punti/Aparri
PH|PHPPL|Pamplona/Aparri
PH|PHPPP|Pagudpud, Luzon
PH|PHPPS|Puerto Princesa, Palawan
PH|PHPRA|Parang
PH|PHPRO|Poro/San Fernando
PH|PHPSL|Pasaleng, Luzon
PH|PHPTL|Puntalinao/Mati
PH|PHPUG|Pugad/Bislig
PH|PHPUL|Pulupandan
PH|PHQBI|Quinabigan
PH|PHQBL|Quinablagan/Mati
PH|PHQPT|Quipit Bay/Ozamis
PH|PHQUE|Queson/Siain
PH|PHQUI|Quiddiao/Aparri
PH|PHREA|Real/Siain
PH|PHRLN|Romblon, PH
PH|PHROM|Romblon, PH ROM
PH|PHRXS|Roxas/Puerto Princesa
PH|PHSAG|Sagay/Iloilo
PH|PHSAN|Santa Ana/Aparri
PH|PHSAS|Sasa/Davao
PH|PHSAY|Sayao/Batangas
PH|PHSBB|Sabbot/Siain
PH|PHSBG|Sabang
PH|PHSBI|Subic
PH|PHSBY|Sablayan/Batangas
PH|PHSCA|San Carlos/Dumaguete
PH|PHSCR|Santa Cruz/Sual
PH|PHSCT|Santa Catalina/Dumaguete
PH|PHSDG|Sindangan/Ozamis
PH|PHSFE|San Fernando, Luzon
PH|PHSFS|Subic Bay
PH|PHSGD|Sogod/Tacloban
PH|PHSIG|Sigayan/Sultan Naga Dimaporo
PH|PHSIN|Siain, Luzon
PH|PHSIO|San Ignacio/Mati
PH|PHSIR|Siari/Ozamis
PH|PHSIS|San Isidro/Sanjose
PH|PHSIY|Siay/Zamboanga
PH|PHSJI|San Jose Apt, Mindoro
PH|PHSKU|Sultan Kudarat/Dadiangas
PH|PHSLM|Salomague
PH|PHSLU|Santa Lucia/Puerto Princesa
PH|PHSMA|Santa Maria/Zamboanga
PH|PHSMR|Semirara
PH|PHSNG|Sangi/Cebu
PH|PHSNI|Santa Nino
PH|PHSOR|Sorsogon/Legaspi
PH|PHSPQ|San Pio Quinto/Aparri
PH|PHSTE|San Teodoro/Batangas
PH|PHSUA|Sual
PH|PHSUG|Surigao, Mindanao
PH|PHTAC|Tacloban, Leyte
PH|PHTAG|Tagbilaran, Bohol
PH|PHTAL|Talibon
PH|PHTAN|Tandayag
PH|PHTAY|Taytay/Puerto Princesa
PH|PHTBC|Tabaco/Legaspi
PH|PHTBG|Tabangoa
PH|PHTBU|Tagabuli/Davao
PH|PHTDC|Tandoc
PH|PHTDG|Tandag/Bislig
PH|PHTGD|Tagudin/San Fernando
PH|PHTGI|Tuguis/Dadiangas
PH|PHTGL|Taguilon/Ozamis
PH|PHTGN|Tambungon/Davao
PH|PHTGO|Tagoloan
PH|PHTGT|Taguite Bay/Zamboanga
PH|PHTGW|Tungawan Bay/Zamboanga
PH|PHTIB|Tibungco/Davao
PH|PHTIN|Tindalo Oil Field
PH|PHTKW|Tagkawayan/Siain
PH|PHTLD|Toledo/Cebu
PH|PHTLG|Tolong/Dumaguete
PH|PHTLM|Talomo/Davao
PH|PHTLP|Tolopo
PH|PHTLS|Tolosa/Tacloban
PH|PHTNU|Tanauan/Tacloban
PH|PHTOB|Toboso/Dumaguete
PH|PHTON|Tubigon
PH|PHTTO|Taganito
PH|PHULY|Ulugan Bay
PH|PHURR|Umrur
PH|PHVCS|Victorias, Negros
PH|PHVNV|Villanueva
PH|PHVTL|Vitali/Zamboanga
PH|PHVTO|Vito/Iloilo
PH|PHWAS|Wasag/Dadiangas
PH|PHWAW|Wawa/Batangas
PH|PHWNP|Naga/Zamboanga
PH|PHXSO|Siocon/Zamboanga
PH|PHZAM|Zamboanga
PK|PKBQM|Muhammad Bin Qasim/Karachi
PK|PKGWD|Gwadar
PK|PKJIW|Jiwani
PK|PKKBA|Keti Bandar
PK|PKKBU|Keti Bunder
PK|PKKCT|Karachi Container Terminal
PK|PKKHI|Karachi
PK|PKKIA|Kiamari
PK|PKORW|Ormara
PK|PKPCT|Pakistan International Container Terminal/Karachi
PK|PKPSI|Pasni
PK|PKQCT|Qasim International Container Terminal/Karachi
PL|PL6MA|Dabrowka
PL|PLBEK|Bielinek
PL|PLBLZ|Plblz
PL|PLBRK|Brzostek Policzko
PL|PLBYC|Byczyna
PL|PLBZG|Bydgoszcz
PL|PLBZI|Burzenin
PL|PLCDB|Czarna Dabrowka
PL|PLCH3|Chroscice
PL|PLCPL|Chobienice
PL|PLDAR|Darlowo
PL|PLDCZ|Duczki
PL|PLDZN|Dziwnow
PL|PLELB|Elblag
PL|PLFBK|Frombork
PL|PLGDN|Gdansk
PL|PLGDY|Gdynia
PL|PLGKI|Glinki
PL|PLGKZ|Gorki Zachodnie
PL|PLHEL|Hel
PL|PLIT5|Piorunow
PL|PLIYC|Iwierzyce
PL|PLJDZ|Jedlina-Zdroj
PL|PLKAO|Kamien Pomorski
PL|PLKLY|Kostomloty
PL|PLKMR|Krynica Morska, PL
PL|PLKOD|Krosno Odrzanskie
PL|PLKOL|Kolobrzeg
PL|PLKPW|Kraplewo
PL|PLKRM|Krynica Morska, PL KRM
PL|PLKUY|Losiow
PL|PLKYK|Kamyk
PL|PLKZ4|Korzenna
PL|PLLEA|Leba
PL|PLLPN|Lipiany
PL|PLLUU|Janowiec
PL|PLMA9|Klaj
PL|PLMID|Miedzyzdroje
PL|PLMK9|Konotopa
PL|PLMKW|Mietkow
PL|PLMNN|Margonin
PL|PLMRE|Mrzezyno
PL|PLNCH|Niechorze
PL|PLNOW|Nowy Port/Gdansk
PL|PLNWA|Nowe Warpno
PL|PLNXA|Mierzyn
PL|PLOLA|Olawa
PL|PLOSD|Osinow Dolny
PL|PLPLC|Police
PL|PLPNW|Polanow
PL|PLPTN|Piatnica
PL|PLPZN|Pszenno
PL|PLROI|Rokietnica
PL|PLRUC|Ruchocice
PL|PLRWL|Rewal
PL|PLSCA|Siennica Rozana
PL|PLSJK|Karsibor
PL|PLSKJ|Skolyszyn
PL|PLSKN|Skolwin
PL|PLSOP|Sopot
PL|PLSPA|Stepnica
PL|PLSWI|Swinoujscie
PL|PLSY2|Sroczyn
PL|PLSZZ|Szczecin
PL|PLTBZ|Trzebiez
PL|PLUMS|Ustronie Morskie
PL|PLURD|Urad
PL|PLUST|Ustka
PL|PLWIU|Widuchowa
PL|PLWLA|Wladyslawowo
PL|PLWLI|Wolin
PL|PLWOL|Wolborz
PL|PLWZO|Wegorzyno
PL|PLXXX|RIS Inland waterways, PL
PL|PLZAA|Czarna
PL|PLZGO|Zagorow
PL|PLZIC|Dziecmierowo
PL|PLZIN|Grodziczno
PL|PLZNI|Znin
PM|PMFSP|Saint-Pierre, PM
PN|PNPCN|Pitcairn Is
PR|PRARE|Arecibo
PR|PRARR|Arroyo
PR|PRBQN|Aguadilla
PR|PRCEI|Ceiba
PR|PRGUX|Guanica
PR|PRGUY|Guayanilla
PR|PRLAM|Las Mareas (Guayama)
PR|PRMAZ|Mayaguez
PR|PRPJO|Puerto de Jobos
PR|PRPSE|Ponce
PR|PRPYA|Puerto Yabucoa
PR|PRSAL|Salinas, PR
PR|PRSBS|San Sebastian, PR
PR|PRSJU|San Juan, PR
PT|PTABF|Albufeira
PT|PTADG|Amoreira da Gandara
PT|PTADH|Angra do Heroismo
PT|PTAFR|Sao Pedro da Afurada
PT|PTAGD|Aguda
PT|PTAGR|Almograve
PT|PTANG|Angeiras
PT|PTARP|Armacao de Pera
PT|PTAVE|Aveiro
PT|PTAVP|Pindelo
PT|PTAZM|Azenhas do Mar
PT|PTBAN|Banatica
PT|PTBAO|Barro
PT|PTBEI|Beijos
PT|PTBNG|Benagil
PT|PTBOC|Bouca
PT|PTBRA|Joane
PT|PTBRG|Burgau
PT|PTBTR|Baltar
PT|PTBUS|Bustos
PT|PTCAC|Cacem
PT|PTCAL|Calheta, Island Sao Jorge
PT|PTCAP|Costa da Caparica
PT|PTCAS|Cascais
PT|PTCDP|Cais do Pico
PT|PTCES|Cambres
PT|PTCLS|Colos
PT|PTCML|Camara de Lobos
PT|PTCNA|Coina
PT|PTCNL|Canical
PT|PTCNV|Castelo do Neiva
PT|PTCPL|Capelo
PT|PTCRB|Casa Branca
PT|PTCRC|Carrasqueira
PT|PTDFZ|Sandim
PT|PTDOU|Douro
PT|PTEST|Estoril
PT|PTFAE|Fao, PT
PT|PTFAO|Faro
PT|PTFDF|Figueira da Foz
PT|PTFDT|Fonte da Telha
PT|PTFNC|Funchal, Madeira
PT|PTFOZ|Foz do Arelho
PT|PTFUZ|Fuzeta
PT|PTGER|Argeriz
PT|PTGIF|Guifoes
PT|PTGUA|Guardizela
PT|PTGUE|Gueifaes
PT|PTHOR|Horta
PT|PTIOR|Penamaior
PT|PTLAJ|Lajes das Flores
PT|PTLDP|Lajes
PT|PTLDR|Lordelo
PT|PTLE2|Maceira
PT|PTLEI|Leixoes
PT|PTLEP|Leca da Palmeira
PT|PTLIS|Lisboa
PT|PTLNS|Lanheses
PT|PTLOS|Lagos, PT
PT|PTMAD|Madalena (Madalena do Pico)
PT|PTMAT|Matosinhos
PT|PTMCH|Machico
PT|PTMDM|Madalena do Mar
PT|PTMLR|Milharado
PT|PTMUS|Murches
PT|PTNAV|Nariz
PT|PTNGV|Valongo
PT|PTNRD|Nordeste
PT|PTOEI|Oeiras
PT|PTOLA|Olhos de Agua
PT|PTOLH|Olhao
PT|PTOPO|Porto
PT|PTPCZ|Porto da Cruz
PT|PTPDL|Ponta Delgada
PT|PTPDS|Ponte de Sor
PT|PTPEN|Peniche
PT|PTPFT|Perafita
PT|PTPMZ|Porto Moniz
PT|PTPOM|Pomarao
PT|PTPRG|Praia da Graciosa
PT|PTPRM|Portimao
PT|PTPRV|Praia da Vitoria
PT|PTPVC|Povoacao
PT|PTPVH|Pegoes Velhos
PT|PTPXO|Porto Santo Island
PT|PTQRT|Quarteira
PT|PTRPX|Rabo de Peixe
PT|PTRQU|Requiao
PT|PTSAG|Sagres
PT|PTSCF|Santa Cruz das Flores
PT|PTSCG|Santa Cruz da Graciosa
PT|PTSET|Setubal
PT|PTSHA|Senhora da Hora
PT|PTSIE|Sines
PT|PTSLZ|Santa Luzia
PT|PTSMI|Sao Miguel
PT|PTSMO|Sao Martinho do Porto
PT|PTSMS|Santa Maria de Sardoura
PT|PTSMT|Sao Mateus, PT
PT|PTSSB|Sesimbra
PT|PTTER|Terceira Island Apt
PT|PTTGO|Monte Trigo
PT|PTTOA|Torreira
PT|PTTPO|Topo
PT|PTTRF|Trafaria
PT|PTTUN|Tunes
PT|PTVAB|Valbom
PT|PTVAG|Vagueira
PT|PTVAR|Varzea do Douro
PT|PTVDC|Viana do Castelo
PT|PTVDP|Vila do Porto
PT|PTVDV|Venda do Pinheiro
PT|PTVEL|Velas
PT|PTVFC|Vila Franca do Campo
PT|PTVFD|Vila de Frades
PT|PTVFX|Vila Franca de Xira
PT|PTVIC|Vila do Conde
PT|PTVLC|Vila Cha
PT|PTVNC|Vila Nova do Corvo
PT|PTVNR|Vila Nova da Rainha
PT|PTVRE|Vila Real de Santo Antonio
PT|PTXZX|Escariz
PT|PTZFM|Zona Franca da Madeira
PW|PWANG|Angaur
PW|PWROR|Koror
PY|PYAGT|Ciudad del Este
PY|PYASU|Asuncion
PY|PYBCM|Barrio Caacupe Mi
PY|PYCAA|Caacupe
PY|PYCAC|Calera Cue
PY|PYCNP|Concepcion, PY
PY|PYENO|Encarnacion
PY|PYFNX|Fenix
PY|PYFUO|Fuerte Olimpo
PY|PYITE|Ita Enramada
PY|PYMRA|Colonia Mariano Roque Alonso
PY|PYPAN|Puerto Antequera
PY|PYPCJ|Puerto la Victoria
PY|PYPGU|Puerto Guarani
PY|PYPSA|Puerto Sara
PY|PYSAN|San Antonio, PY
PY|PYTER|Terport (San Antonio)
PY|PYVLL|Villeta
QA|QAASN|Al Shaheen
QA|QADOH|Doha, QA
QA|QAHAL|Halul
QA|QAHMD|BGN/PCGN1956 - HAMAD
QA|QAHNA|Hanna
QA|QAQAP|Qapco
QA|QAQCH|Qchem
QA|QARLF|Ras Laffan
QA|QARUS|Al Ruwais Qatar
QA|QASLW|As Salwa
QA|QAUMS|Umm Sa'id (Mesaieed)
RE|RELEU|Saint-Leu
RE|RELPT|Le Port
RE|REPOS|Possession
RE|RERSE|Sainte-Rose
RE|RERUN|Saint-Denis
RE|RESPL|Saint-Paul, RE
RE|RESSZ|Sainte-Suzanne
RO|RO5LI|Livezeni
RO|ROAGI|Agigea
RO|ROBAB|Basarabi
RO|ROBCN|Beclean
RO|ROBCT|Bechet
RO|ROBEZ|Bezdead
RO|ROBZI|Bazias
RO|ROCAF|Calafat
RO|ROCAS|Calarasi
RO|ROCEV|Cernavoda
RO|ROCHL|Chilia Veche
RO|ROCHN|Chiscani
RO|ROCND|Constanta
RO|ROCNM|Comisani
RO|ROCOB|Corabia
RO|ROCTS|Cristuru Secuiesc
RO|RODTS|Drobeta-Turnu Severin
RO|ROEFS|Eforie Sud
RO|ROFET|Fetesti
RO|ROFTE|Frecatei
RO|ROGAL|Galati
RO|ROGRG|Giurgiu
RO|ROGUU|Gruiu
RO|ROHAU|Halchiu
RO|ROHDC|Hodac
RO|ROISC|Isaccea
RO|ROJRT|Jaristea
RO|ROLUM|Luminita
RO|ROLUT|Lutita
RO|ROMAC|Macin
RO|ROMAG|Mangalia
RO|ROMAH|Mahmudia
RO|ROMED|Medgidia
RO|ROMGU|Magureni
RO|ROMID|Midia
RO|RONDI|Navodari
RO|ROOJD|Ojdula
RO|ROOLT|Oltenita
RO|ROORV|Orsova
RO|ROOVI|Ovidiu
RO|ROPAL|Poarta Alba
RO|ROPAU|Paulesti
RO|ROPES|Pielesti
RO|ROPPC|Prelipca
RO|ROPSE|Pietroasele
RO|ROPTA|Petelea
RO|RORDE|Rediu
RO|RORNN|Rosia Montana
RO|RORVA|Harsova
RO|ROSUL|Sulina (Port et Zone Franche)
RO|ROTCE|Tulcea
RO|ROTR5|Tureni
RO|ROTUM|Turnu Magurele
RO|ROTUT|Turturesti
RO|ROVTR|Vanatori Neamt
RO|ROXXX|RIS Inland waterways, RO
RO|ROZIC|Zimnicea
RO|ROZUI|Lazuri
RS|RS4SN|Bresnica
RS|RSAPT|Apatin
RS|RSBPA|Backa Palanka
RS|RSBZD|Bezdam
RS|RSDIM|Dimitrovgrad
RS|RSDOB|Dobanovci
RS|RSGNJ|Gnjilane
RS|RSKMA|Kursumlija
RS|RSMSD|Mesarci
RS|RSPHO|Prahovo
RS|RSSKA|Sremski Karlovci
RS|RSVGS|Veliko Gradiste
RS|RSVRA|Vranje
RS|RSVS4|Veternik
RS|RSXXX|RIS Inland waterways, RS
RU|RUABC|Ambarchik
RU|RUABK|Abinsk
RU|RUAER|Sochi
RU|RUAGK|Angarsk
RU|RUAKS|Aksay
RU|RUAMU|Amursk
RU|RUAMV|Amderma
RU|RUARH|Arkhangelsk
RU|RUARM|Arman (Magadan)
RU|RUASF|Astrakhan
RU|RUAZO|Azov
RU|RUB2L|Shebekino
RU|RUBEL|Belushye
RU|RUBEM|Belomorsk
RU|RUBER|Beringovskiy, Port
RU|RUBGV|Bagaevskaya
RU|RUBKH|Bektyashka
RU|RUBKN|Bolshoy Kamen
RU|RUBKT|Belaya Kalitva
RU|RUBLK|Balakhna
RU|RUBLN|Balakhnya
RU|RUBLT|Baltiysk
RU|RUBNK|Bronka Port
RU|RUBOR|Borisova
RU|RUBOS|Boshnyakovo
RU|RUBRK|Lomonosov
RU|RUBVV|Kuril'skiy Burevestnik AFB (Burevestnik AFB)
RU|RUCEE|Cherepovets
RU|RUCHA|Chamgu
RU|RUCHB|Chebarkul'
RU|RUCHM|Chemashi
RU|RUCHU|Chuya
RU|RUCIH|Chikacheva
RU|RUCPC|Cpc Terminal
RU|RUDBK|Dubovka
RU|RUDEE|Yuzhno-Kuril'sk
RU|RUDHA|Derbeshkinskiy
RU|RUDKA|De-Kastri
RU|RUDKS|Dikson
RU|RUDUB|Dubna
RU|RUDUD|Dudinka
RU|RUDYR|Anadyr
RU|RUEGV|Egvekinot
RU|RUEKO|Ekonomiya
RU|RUFIP|Vladivostok, RU
RU|RUFPT|Fish Port Terminal
RU|RUGOJ|Nizhniy Novgorod (ex Gorkiy)
RU|RUGRH|Gremikha
RU|RUGSA|Gorskaya
RU|RUGVY|Gavrilov-Yam
RU|RUHTG|Hatanga
RU|RUHZO|Orekhovo-Zuevo
RU|RUIAA|Igarka
RU|RUIAR|Yaroslavl
RU|RUIDG|Indiga
RU|RUIKS|Tiksi
RU|RUIOK|Iokanka
RU|RUIOY|Ikryanoye
RU|RUIVO|Ivanovo
RU|RUKAN|Kandalaksha
RU|RUKAS|Kashira
RU|RUKDN|Kildin
RU|RUKDT|Kronshtadt
RU|RUKEM|Kem
RU|RUKER|Keret
RU|RUKGD|Kaliningrad
RU|RUKHO|Kholmsk
RU|RUKHV|Khabarovsk
RU|RUKIK|Kirensk
RU|RUKIM|Kimry
RU|RUKIN|Kineshma
RU|RUKIY|Kirovskiy
RU|RUKJA|Krasnojarsk
RU|RUKLK|Kulakovo
RU|RUKLR|Klinsky Rayon
RU|RUKLT|Koltogorskiye
RU|RUKLY|Kalyazin
RU|RUKMA|Kostomuksha
RU|RUKMM|Malaya Kheta
RU|RUKMU|Kamskoye Ustye
RU|RUKMV|Velikaya Kema
RU|RUKNL|Konets Lug
RU|RUKNV|Krasnovodsk, RU
RU|RUKNY|Khvalynsk
RU|RUKOK|Konakovo
RU|RUKOR|Korsakov
RU|RUKOT|Kotel'nyy
RU|RUKPA|Kondopoga
RU|RUKRA|Krasnoyarsk
RU|RUKRF|Korf
RU|RUKRI|Krivosheino
RU|RUKRR|Krasnodar
RU|RUKRY|Krasnyy Yar
RU|RUKSA|Kharasavey
RU|RUKSI|Kasimov
RU|RUKSL|Kislaya Guba
RU|RUKSO|Krasnotur'insk
RU|RUKTY|Khatyrka
RU|RUKUB|Kubekovo
RU|RUKUF|Samara, RU
RU|RUKUR|Kureysk
RU|RUKVO|Kolpashevo
RU|RUKYB|Krasnyye Barrikady
RU|RUKYI|Kolguyev Island
RU|RUKYK|Kireyevskoye
RU|RUKZH|Kozhevnikovo
RU|RUKZM|Kozmino Port
RU|RUKZP|Kavkaz
RU|RULAZ|Lazarev
RU|RULBU|Lyubim
RU|RULDY|Lebedyan'
RU|RULED|Saint Petersburg (ex Leningrad)
RU|RULEO|Leonova
RU|RULES|Lesogorsk
RU|RULEU|Leushinskiye
RU|RULNK|Lensk
RU|RULNR|Linakhamari
RU|RULUG|Lugovoye
RU|RULVR|Lavrentiya
RU|RUMA2|Malino
RU|RUMAG|Magadansky, Port
RU|RUMAS|Miass
RU|RUMCX|Makhachkala
RU|RUMDY|Mamadysh
RU|RUMEG|Medvezhyegorsk
RU|RUMEZ|Mezen
RU|RUMGO|Mago
RU|RUMKR|Makarovo
RU|RUMMK|Murmansk
RU|RUMOG|Mogochin
RU|RUMON|Molchanovo
RU|RUMOW|Moskva
RU|RUMSH|Mys Shmidta
RU|RUMVO|Moskalvo
RU|RUNAC|Naberezhnyye Chelny
RU|RUNAR|Narym
RU|RUNDK|Novodvinsk
RU|RUNEV|Nevelsk
RU|RUNIA|Nikolayevsk-na-Amure
RU|RUNJC|Nizhnevartovsk
RU|RUNJK|Nakhodka
RU|RUNLK|Neftelensk
RU|RUNMK|Novomoskovsk
RU|RUNNM|Naryan Mar
RU|RUNOG|Nogliki
RU|RUNPE|Nizhnyaya Pesha
RU|RUNVS|Novorossiysk
RU|RUOHO|Okhotsk
RU|RUOKA|Okha, Sakhalin
RU|RUOKT|Oktyabr'skiy
RU|RUOKZ|Okruzhnoe
RU|RUOLB|Bukhta Ol'ga
RU|RUOLG|Olenya, Guba
RU|RUOLO|Oleniy Ostrov
RU|RUOLP|Ol'ga
RU|RUOMK|Olekminsk
RU|RUONG|Onega
RU|RUOYA|Olya
RU|RUOYE|Oktyabrskoye
RU|RUOZE|Oranzherei
RU|RUOZK|Ozerko
RU|RUOZY|Ozery
RU|RUPCE|Pechenga
RU|RUPEK|Petrokrepost
RU|RUPES|Petrozavodsk
RU|RUPEX|Pechora
RU|RUPGE|Peregrebnoye
RU|RUPGN|Prigorodnoye
RU|RUPHS|Prokhorovskiy
RU|RUPKC|Petropavlovsk-Kamchatskiy
RU|RUPNV|Polnovat
RU|RUPNY|Pionerskiy
RU|RUPOK|Engels
RU|RUPRI|Primorsk (Koivisto)
RU|RUPRN|Poronaisk
RU|RUPRY|Preobrazheniye
RU|RUPSE|Posyet
RU|RUPTN|Plastun
RU|RUPTP|Potapova
RU|RUPUD|Pudozh
RU|RUPVS|Provideniya, Bukhta
RU|RUPWE|Pevek
RU|RUPYO|Poyarkovo
RU|RURDP|Rudnaya Pristan
RU|RURND|Rostov-na-Donu
RU|RUROV|Rostov
RU|RURTW|Saratov
RU|RURUB|Rubnoye
RU|RURYB|Rybinsk
RU|RURYK|Krasnoturansk
RU|RURZV|Rzhev
RU|RUSAB|Sabetta
RU|RUSAK|Aleksandrovsk-Sakhalinskiy
RU|RUSEG|Segezha
RU|RUSEW|Severodvinsk
RU|RUSHA|Shakhtersk
RU|RUSIZ|Siziman
RU|RUSKA|Slavyanka
RU|RUSLH|Salekhard
RU|RUSLK|Solovki
RU|RUSNG|Solnechnogorsk
RU|RUSOG|Sovetskaya Gavan
RU|RUSPA|Spafaryeva, O
RU|RUSRM|Severomorsk
RU|RUSSK|Sovetsk
RU|RUSTR|Streika
RU|RUSTY|Svetlyy
RU|RUSVE|Svetlaya
RU|RUSVK|Severo-Kurilsk
RU|RUSYZ|Syzran
RU|RUSZZ|Sestroretsk
RU|RUTAG|Taganrog
RU|RUTAM|Taman'
RU|RUTAU|Tauisk
RU|RUTAY|Tayura
RU|RUTAZ|Tazovskiy
RU|RUTDO|Trudfront
RU|RUTOI|Tol'yatti
RU|RUTRR|Trifonov Ruchey
RU|RUTTI|Tolyatti
RU|RUTUA|Tuapse
RU|RUTVK|Timashevsk
RU|RUUCH|Ust Chaun
RU|RUUEL|Uelen
RU|RUUGC|Uglich
RU|RUUGL|Uglegorsk
RU|RUUKK|Ust-Kamchatsk
RU|RUULU|Ust'-Luga
RU|RUUMB|Umba
RU|RUURA|Ura-Guba
RU|RUVAR|Varandey
RU|RUVAY|Vaygach
RU|RUVIT|Vitino
RU|RUVKR|Vankarem
RU|RUVLG|Volga
RU|RUVMS|Vostokmorservice
RU|RUVNN|Vanino
RU|RUVNY|Venyov
RU|RUVOG|Volgograd
RU|RUVTM|Vitim
RU|RUVTZ|Vityaz
RU|RUVVO|Vladivostok, RU VVO
RU|RUVYE|Vertikoye
RU|RUVYG|Vyborg
RU|RUVYK|Vyksa
RU|RUVYP|Vostochnyy Port
RU|RUVYS|Vysotsk
RU|RUVZB|Vozrozhdeniya, Bukhta
RU|RUVZH|Volzhsk
RU|RUXC2|Kotel'niki
RU|RUYAB|Yagelnaya Bukhta
RU|RUYAM|Yamburg
RU|RUYEY|Yeysk
RU|RUYTS|Yartsevo
RU|RUZAO|Zavyalova, O
RU|RUZAR|Zarubino
RU|RUZCA|Balozhi
RU|RUZDK|Zelenodol'sk
RU|RUZEM|Zeleniy Mys
RW|RWNSA|Nyagatare
RW|RWRUB|Rubengera
RW|RWRW4|Rwamagana
SA|SAAHA|Al Hada
SA|SAALK|Al Khobar, SA
SA|SAAMU|Al Muajjiz
SA|SAAQK|Al Khobar, SA AQK
SA|SABUR|Buraydah
SA|SADHA|Dhahran
SA|SADHU|Port of NEOM
SA|SADMM|Ad Dammam
SA|SAEJH|Wedjh
SA|SAGIZ|Jizan
SA|SAJBI|Al Jubayl Industrial City
SA|SAJEC|Jazan Economic City
SA|SAJED|Jeddah
SA|SAJUB|Jubail
SA|SAJUT|Juaymah Terminal
SA|SAJYC|Jeddah Yachts Club Port
SA|SAKAC|King Abdullah City
SA|SAKHU|Al Khuraibah
SA|SALIT|Lith, SA
SA|SAMAK|Makkah
SA|SAMAN|Manailih
SA|SAMUF|Manfouha
SA|SANEO|Neom
SA|SAQAH|Al Qahmah
SA|SAQAL|Qalsn
SA|SAQUN|Al Qunfudah
SA|SAQUR|Qurayyah
SA|SARAB|Rabigh
SA|SARAM|Ras al Mishab
SA|SARAR|Ras al Khafji
SA|SARAZ|Ras Al-Khair
SA|SARTA|Ras Tanura
SA|SASHU|Shuaibah
SA|SASUH|Salboukh
SA|SAVLA|Umm Lajj
SA|SAYBI|Yanbu Industrial City
SA|SAYNB|Yanbu commercial city
SA|SAZUY|Zulayfayn
SB|SBAKS|Auki, Malaita Is
SB|SBALB|Allardyce Harbour, Sta Isabel Is
SB|SBAOB|Aola Bay
SB|SBCHY|Choiseul Bay
SB|SBGZO|Gizo
SB|SBHIR|Honiara, Guadalcanal Is
SB|SBIRA|Kirakira, San Cristobal Is
SB|SBLAT|Lata
SB|SBLEV|Lever Harbour
SB|SBLOF|Lofung
SB|SBNEM|Nemba
SB|SBNOR|Noro, New Georgia
SB|SBRIN|Ringgi Cove, Kolombangara
SB|SBRUS|Marau Sound, Guadalcanal Is
SB|SBSCZ|Santa Cruz Is
SB|SBSHH|Shortland Harbour
SB|SBTLG|Tulagi, Ngella
SB|SBVIU|Viru Harbour
SB|SBXYA|Yandina, Russell Island
SC|SCMAW|Mahe, SC
SC|SCPOV|Port Victoria
SC|SCVIC|Victoria, SC
SD|SDMBH|Marsa Bashayer
SD|SDPZU|Port Sudan
SD|SDSWA|Swakin
SE|SEAAR|Ar
SE|SEADG|Arildslage
SE|SEAGB|Agnesberg
SE|SEAGE|Ange
SE|SEAGN|Alvangen
SE|SEAHU|Ahus
SE|SEALA|Ala
SE|SEALF|Alfredshem
SE|SEALN|Alvenas
SE|SEAMA|Amal
SE|SEANK|Ankarsvik
SE|SEANN|Ann
SE|SEARA|Arboga
SE|SEARB|Arbra
SE|SEARK|Arnoviken
SE|SEARV|Arvika
SE|SEASD|Askersund
SE|SEASU|Arkosund
SE|SEBAA|Balsta
SE|SEBAC|Backviken
SE|SEBAS|Bastad
SE|SEBAT|Batskarsnas
SE|SEBBH|Barsebackshamn
SE|SEBDQ|Boda
SE|SEBEA|Bergkvara
SE|SEBER|Bergs oljehamn
SE|SEBGA|Berga Orlogsskolor
SE|SEBJR|Bjarred
SE|SEBLA|Blankaholm
SE|SEBLD|Bovallstrand
SE|SEBOG|Borensberg
SE|SEBOH|Bohus
SE|SEBOL|Bollstabruk
SE|SEBOM|Borgholm
SE|SEBRE|Bredviken
SE|SEBRO|Brofjorden
SE|SEBRT|Brottby
SE|SEBRU|Brunflo
SE|SEBTF|Bengtsfors
SE|SEBUR|Burea
SE|SEBUV|Burgsvik
SE|SEBVK|Braviken
SE|SEBYX|Byxelkrok
SE|SEDEG|Degerhamn
SE|SEDJN|Djuron
SE|SEDJP|Djupvik, SE
SE|SEDJU|Djurmo
SE|SEDLA|Dalaro
SE|SEDOM|Domsjo
SE|SEDON|Donso
SE|SEDRT|Drottningholm
SE|SEDYN|Dynas
SE|SEELL|Elleholm
SE|SEELO|Ellos
SE|SEENK|Enkoping
SE|SEESS|Essvik
SE|SEFAG|Falkenberg, SE
SE|SEFAK|Fagervik
SE|SEFAR|Farjestaden
SE|SEFBK|Fiskebackskil
SE|SEFIG|Figeholm
SE|SEFIL|Filipstad
SE|SEFIS|Fiskeback
SE|SEFJA|Fjallbacka
SE|SEFKG|Falkoping
SE|SEFLI|Flivik
SE|SEFOR|Forsmark
SE|SEFRA|Frano
SE|SEFSB|Falsterbo
SE|SEFSD|Farosund
SE|SEGAM|Gamleby
SE|SEGKS|Gustavsvik/Stockholm
SE|SEGKV|Grankullavik
SE|SEGLM|Glommen
SE|SEGNR|Grono
SE|SEGOA|Gota
SE|SEGOR|Gorsingeholm
SE|SEGOT|Goteborg
SE|SEGRD|Grundsund
SE|SEGRE|Grebbestad
SE|SEGRH|Grisslehamn
SE|SEGRU|Gruvon
SE|SEGUB|Gustavsberg
SE|SEGUN|Gunnebo
SE|SEGUS|Gustavsvik
SE|SEGVN|Gravarne
SE|SEGVX|Gavle
SE|SEHAA|Haparanda
SE|SEHAC|Hackas
SE|SEHAD|Halmstad
SE|SEHAH|Haraholmen
SE|SEHAK|Hallstavik
SE|SEHAN|Hargshamn
SE|SEHAS|Hallstanas
SE|SEHBG|Hamburgsund
SE|SEHBV|Hasselbyverket/Stockholm
SE|SEHEL|Helsingborg
SE|SEHER|Herrang
SE|SEHGS|Hogsjo
SE|SEHLD|Holmsund
SE|SEHLS|Hallekis
SE|SEHMR|Hammar
SE|SEHNB|Horneborg
SE|SEHND|Harnosand
SE|SEHNF|Hornefors
SE|SEHOG|Hoganas
SE|SEHON|Honsater
SE|SEHST|Heestrand
SE|SEHUN|Hunnebostrand
SE|SEHUS|Husum, SE
SE|SEHUV|Hudiksvall
SE|SEHYP|Hyppeln
SE|SEIGG|Iggesund
SE|SEJAR|Jarfalla
SE|SEJAT|Jatterson
SE|SEJKG|Jonkoping
SE|SEJNA|Jorlanda
SE|SEJOH|Johannedal
SE|SEKAA|Karlskrona
SE|SEKAF|Stra
SE|SEKAG|Kage
SE|SEKAK|Karlsvik
SE|SEKAL|Kalmarsand
SE|SEKAN|Karlshamn
SE|SEKAS|Karskar
SE|SEKAT|Katthammarsvik
SE|SEKAX|Kalix
SE|SEKBK|Karlholmsbruk
SE|SEKGG|Kagghamra
SE|SEKGM|Klagshamn
SE|SEKGR|Kungsor
SE|SEKHN|Kristinehamn
SE|SEKID|Kristianstad
SE|SEKKS|Kyrkesund
SE|SEKLA|Klavrestrom
SE|SEKLD|Kladesholmen
SE|SEKLI|Klintehamn
SE|SEKLR|Kalmar
SE|SEKMH|Kopmanholmen
SE|SEKOG|Koping
SE|SEKPH|Kappelshamn
SE|SEKPS|Kapellskar
SE|SEKRF|Kramfors
SE|SEKRH|Karehamn
SE|SEKSD|Karlstad
SE|SEKUA|Kungsbacka
SE|SEKUB|Kubikenborg
SE|SEKUN|Kungshamn
SE|SEKUV|Kungalv
SE|SEKVA|Kvarnholmen
SE|SEKVH|Kopparverkshamnen
SE|SEKVK|Kalvik
SE|SEKXV|Karlsborg Axelvik
SE|SEKYR|Kyrkebyn
SE|SELAA|Landskrona
SE|SELAV|Landvetter
SE|SELDK|Lidkoping
SE|SELDO|Lodose
SE|SELED|Lilla Edet
SE|SELIM|Limhamn
SE|SELIO|Lidingo
SE|SELIS|Linanas
SE|SELJP|Ljungsarp
SE|SELJU|Ljusne
SE|SELLA|Lulea
SE|SELOD|Loddekopinge
SE|SELOM|Lomma
SE|SELOT|Loten
SE|SELOU|Loudden/Stockholm
SE|SELUG|Lugnvik
SE|SELUN|Lovholmen
SE|SELVR|Lovanger
SE|SELYS|Lysekil
SE|SEMAD|Mariestad
SE|SEMAN|Marsviken
SE|SEMAR|Marieberg
SE|SEMAV|Marviken
SE|SEMDM|Munkedalshamn
SE|SEMEM|Mem
SE|SEMLE|Molle
SE|SEMLO|Mollosund
SE|SEMMA|Malmo
SE|SEMON|Monsteras
SE|SEMOO|Mo
SE|SEMOR|Morbylanga
SE|SEMRF|Mariefred
SE|SEMSD|Marstrand
SE|SEMSK|Musko
SE|SEMUN|Munksund
SE|SENAS|Nas
SE|SENAV|Navekvarn
SE|SENHN|Nyhamn
SE|SENJA|Norrbottens Jarnverk-SSAB
SE|SENOE|Norrtalje
SE|SENOG|Nordmaling
SE|SENOL|Nol (ports)
SE|SENOR|Norrbyskar
SE|SENOT|Norrsundet
SE|SENRK|Norrkoping
SE|SENRR|Norvik
SE|SENST|Norastrom
SE|SENYN|Nynashamn
SE|SENYO|Nykoping
SE|SEOAX|Oaxen
SE|SEOBB|Obbola
SE|SEOCO|Ockero
SE|SEOEN|On
SE|SEOER|Ornskoldsvik
SE|SEOGR|Oregrund
SE|SEORT|Ortviken
SE|SEORV|Orviken
SE|SEOSK|Oskarshamn
SE|SEOST|Ostrand
SE|SEOTT|Otterbacken
SE|SEOXE|Oxelosund
SE|SEPAS|Paskallavik
SE|SEPHM|Pataholm
SE|SEPIT|Pitea
SE|SERAA|Raa
SE|SERAM|Ramvik
SE|SERBY|Ronnebyhamn
SE|SERIN|Ringhals
SE|SERNB|Ronneby
SE|SERNG|Ronnang
SE|SERNH|Ronehamn
SE|SEROR|Ronnskar
SE|SEROV|Ronnskarsverken
SE|SERUV|Rundvik
SE|SESAE|Sandarne
SE|SESAF|Saffle
SE|SESAK|Sandvik
SE|SESBB|Saltsjo-Boo
SE|SESBN|Saltsjobaden
SE|SESDK|Sundsbruk
SE|SESDL|Sundsvall
SE|SESDS|Studsvik
SE|SESEA|Svedala
SE|SESES|Seskaro
SE|SESFT|Skelleftea
SE|SESGM|Skagshamn
SE|SESGT|Sigtuna
SE|SESIK|Sikea
SE|SESIM|Simrishamn
SE|SESKB|Skarblacka
SE|SESKE|Skelleftehamn
SE|SESKL|Skalhamn
SE|SESKM|Skarhamn
SE|SESKN|Skuthamn
SE|SESKO|Skoghall
SE|SESKR|Skredsvik
SE|SESKT|Skattkarr
SE|SESLI|Slite
SE|SESMD|Stromstad
SE|SESMN|Storuman
SE|SESMO|Smogen
SE|SESMS|Salmis
SE|SESND|Svanesund
SE|SESNR|Skanor
SE|SESOE|Sodertalje
SE|SESOG|Soderkoping
SE|SESOL|Solvesborg
SE|SESOO|Soderhamn
SE|SESOR|Soraker
SE|SESPP|Simpevarp
SE|SESPR|Sprangsviken
SE|SESSR|Skutskar
SE|SESTA|Stocka
SE|SESTE|Stenungsund
SE|SESTG|Stigtomta
SE|SESTJ|Stavsjo
SE|SESTK|Stockviksverken
SE|SESTL|Saltkallan
SE|SESTO|Stockholm
SE|SESTQ|Strangnas
SE|SESTR|Sandvik, Styrso
SE|SESTU|Stugsund
SE|SESTV|Stora Vika
SE|SESUD|Stocksund
SE|SESUG|Sundbyberg
SE|SESUN|Sund, SE
SE|SESUR|Surte
SE|SESUS|Storugns
SE|SESVK|Svartvik
SE|SESVX|Svano
SE|SETHN|Trollhattan
SE|SETOA|Torshalla
SE|SETOE|Tore
SE|SETOV|Torekov
SE|SETRG|Trelleborg
SE|SETSL|Traslovslage
SE|SETTD|Tomtbod
SE|SETUN|Tunadal
SE|SEUDD|Uddevalla
SE|SEUGN|Ulebergshamn
SE|SEULF|Ulfvik
SE|SEUME|Umea
SE|SEUND|Underas
SE|SEUPP|Uppsala
SE|SEURS|Ursviken
SE|SEUTA|Utansjo
SE|SEVAA|Valberg, SE
SE|SEVAG|Varberg
SE|SEVAJ|Vaja
SE|SEVAK|Valdemarsvik
SE|SEVAL|Vallvik
SE|SEVAN|Vanersborg
SE|SEVBY|Visby
SE|SEVER|Verkeback
SE|SEVGN|Vargon
SE|SEVGO|Vrango
SE|SEVIV|Vivstavarv
SE|SEVRB|Varby
SE|SEVST|Vasteras
SE|SEVVK|Vastervik
SE|SEVXH|Vaxholm
SE|SEWAL|Wallhamn
SE|SEYST|Ystad
SG|SGAYC|Pulau Ayer Chawan
SG|SGCHG|Changi
SG|SGJUR|Jurong, SG
SG|SGKEP|Keppel
SG|SGPAP|Pasir Panjang, SG
SG|SGPPT|PASIR PANJANG Terminal
SG|SGPUB|Pulau Bukom
SG|SGSCT|Singapore Container Terminal
SG|SGSEB|Pulau Sebarok
SG|SGSEM|Sembawang
SG|SGSIN|Singapore
SG|SGSLT|Seletar
SG|SGTPG|Tanjong Pagar
SG|SGTPN|Tanjong Penjuru
SG|SGTUA|Tuas
SH|SHASC|Ascension
SH|SHASI|Georgetown, SH
SH|SHRPT|Rupert's Bay
SH|SHSHN|Jamestown
SH|SHTDC|Tristan da Cunha
SI|SIDBO|Dobrovo
SI|SIIZO|Izola
SI|SIJAR|Jarenina
SI|SIJCE|Jesenice
SI|SIKOP|Koper
SI|SILU6|Trojane
SI|SIPIR|Piran
SI|SIPOW|Portoroz
SI|SIROG|Rogasovci
SI|SIS8L|Selca
SI|SISEC|Secovlje
SI|SISLV|Lukovica pri Domzalah
SI|SISML|Mala Nedelja
SI|SITOL|Tolmin
SI|SIVB9|Vremski Britof
SI|SIVOJ|Vojnik
SI|SIVRA|Vransko
SI|SIVUH|Vuhred
SI|SIXZA|Zgornji Jakobski Dol
SI|SIZ35|Zgornji Leskovec
SI|SIZ42|Zagorje ob Savi
SI|SIZ95|Zgornje Jezersko
SI|SIZAB|Zabnica
SI|SIZAG|Zagradec
SI|SIZAV|Zavrc
SI|SIZBU|Zabukovje nad Sevnico
SI|SIZDO|Zdole
SI|SIZET|Zetale
SI|SIZGB|Zgornja Besnica
SI|SIZGK|Zgornja Korena
SI|SIZGL|Zgornja Loznica
SI|SIZGP|Zgornja Polskava
SI|SIZGV|Zgornja Velka
SI|SIZID|Zidani Most
SI|SIZIR|Zirovnica
SI|SIZUZ|Zuzemberk
SJ|SJBAR|Barentsburg
SJ|SJLYR|Longyearbyen
SJ|SJNYA|Ny-Alesund
SJ|SJSVE|Sveagruva
SK|SKBAB|Bratislava Port
SK|SKBCK|Beckov
SK|SKDF4|Spissky Stiavnik
SK|SKDVO|Dvorniky
SK|SKDXZ|Valaska
SK|SKFD3|Krasno
SK|SKGLT|Galanta
SK|SKHIL|Mojmirovce
SK|SKK87|Sady nad Torysou
SK|SKKAO|Kolarovo
SK|SKKNP|Komarno Port
SK|SKKVE|Kvetoslavov
SK|SKMAT|Martovce
SK|SKMOD|Modra
SK|SKPLB|Praha
SK|SKPOP|Poprad
SK|SKSLK|Siladice
SK|SKTBE|Trencianske Bohuslavice
SK|SKTEP|Teplicka nad Vahom
SK|SKTLM|Tlmace
SK|SKTNA|Trnava
SK|SKTUT|Turcianske Teplice
SK|SKVZK|Vel'ke Zlievce
SK|SKXCV|Mala Trna
SK|SKXXX|RIS Inland waterways, SK
SK|SKZIA|Ziar nad Hronom
SL|SLBTE|Bonthe
SL|SLFNA|Freetown
SL|SLKSY|Kissy
SL|SLNIT|Nitti
SL|SLPEP|Pepel
SL|SLSBO|Sherbro
SM|SMAQ8|Gualdicciolo
SN|SNDKR|Dakar
SN|SNFOU|Foundiougne
SN|SNKLC|Kaolack
SN|SNLYN|Lyndiane
SN|SNMBA|M'bao Terminal
SN|SNXLS|Saint Louis, SN
SN|SNZIG|Ziguinchor
SO|SOBBO|Berbera
SO|SOELM|El Maan
SO|SOGHR|Giohar
SO|SOGRC|Garacad
SO|SOKMU|Kismayu
SO|SOMER|Merca
SO|SOMGQ|Mogadishu
SR|SRABN|Albina
SR|SRAGI|Wageningen, SR
SR|SRICK|Nieuw Nickerie
SR|SRLLW|Lelydorp
SR|SRMOJ|Moengo
SR|SRPBM|Paramaribo
SR|SRPRM|Paranam
SR|SRSMA|Smalkalden
ST|STPCP|Principe
ST|STSAA|Santo Antonio
ST|STTMS|Sao Tome Island
SV|SVAPO|Apopa
SV|SVAQJ|Acajutla
SV|SVBEL|Belfast, SV
SV|SVLLD|La Libertad, SV
SV|SVLUN|La Union
SV|SVMAN|El Manzanillo
SV|SVMIR|Miramar, SV
SV|SVNCU|Nuevo Cuscatlan
SV|SVNHZ|Nahuizalco
SV|SVSAL|San Salvador
SV|SVSSO|Armenia
SV|SVTUE|Moncagua
SX|SXGES|Gallis Bay
SX|SXMAR|Marigot, SX
SX|SXPHI|Philipsburg, SX
SX|SXSXM|Sint-Maarten Apt
SY|SYALD|Al Ladhiqiyah
SY|SYARW|Arwad
SY|SYBAN|Baniyas
SY|SYBEN|Banghazi
SY|SYDAM|Damascus (Damas)
SY|SYLTK|Latakia
SY|SYTAO|Tartus Oil Terminal
SY|SYTTS|Tartus
SZ|SZ7DS|Sidvokodvo
SZ|SZMAL|Malkerns
SZ|SZNHL|Nhlangano
TC|TC9CB|Cockburn Harbour
TC|TCGDT|Grand Turk Island
TC|TCNCA|North Caicos
TC|TCPLS|Providenciales
TC|TCSLX|Salt Cay
TC|TCXSC|South Caicos
TF|TFPFR|Port-aux-Francais
TG|TGANE|Aneho
TG|TGKPE|Kpeme
TG|TGLFW|Lome
TH|THBAI|Bangpoomai
TH|THBEN|Benchamas
TH|THBKK|Bangkok
TH|THBMT|Bangkok Modern Terminals/Bangkok
TH|THBND|Ban Don
TH|THBNG|Bangnara
TH|THBNK|Ban Kantang
TH|THBNL|Ban Laem
TH|THBPG|Ban Pong
TH|THBPK|Ban Prakop Customs House
TH|THBSP|Bang Saphan
TH|THBTC|Bangpakong Terminal
TH|THBTP|Ban Talat Takua Pa
TH|THCHA|Chanthaburi
TH|THCHS|Chiang Saen Customs House
TH|THCHU|Chumphon
TH|THECT|Ekachai Container Terminal
TH|THERA|Erawan
TH|THHOP|Hoping, TH
TH|THI6C|T S Transport and Logistics
TH|THKAN|Kantang
TH|THKHA|Khanom
TH|THKLA|Ko Lanta
TH|THKLY|Khlong Yai
TH|THKPT|Kamphaeng Phet
TH|THKRU|Phra Khanong
TH|THKRV|Krabi
TH|THKSI|Ko Sichang
TH|THKSM|Ko Samui
TH|THKYO|Ko Yao
TH|THLAS|Lang Suan
TH|THLCH|Laem Chabang
TH|THMAT|Map Ta Phut
TH|THMEK|Mae Klong
TH|THNHP|NH Prosperity
TH|THNIM|Nim Port
TH|THNKT|Nakhon Si Thammarat
TH|THNRW|Narathiwat
TH|THPHA|Phang-Nga
TH|THPKB|Pakbara
TH|THPKN|Pak Nam
TH|THPKP|Pak Phanang
TH|THPKT|Phuket Port
TH|THPLA|Platong
TH|THPPA|Phra Pradaeng
TH|THPPC|Prachuap Port
TH|THPTN|Pattani
TH|THPTR|Photharam
TH|THPYT|Phahon Yothin Customs House
TH|THRNN|Ranong
TH|THSAP|Samut Prakan
TH|THSAT|Sattahip
TH|THSCS|Sahathai Coastal Seaport
TH|THSGK|Songkhla
TH|THSHT|Actu-lum
TH|THSIC|Sichon
TH|THSNT|Satun
TH|THSRI|Si Racha
TH|THSSW|Siamgas and Petrochemicals
TH|THTAB|Tak Bai Customs House
TH|THTAC|Tha Chaleap
TH|THTHA|Tha Sala
TH|THTPP|Tungprong Pt
TH|THTRG|Trang
TH|THUCT|Unithai Container Terminal
TH|THURT|Surat Thani
TK|TKAFU|Atafu
TK|TKFKO|Fakaofo
TK|TKNKU|Nukunonu
TL|TLDIL|Dili
TM|TMALT|Altyn Asyr
TM|TMCHE|Cheleken
TM|TMHAL|Halach
TM|TMKRA|Krasnovodsk, TM
TM|TMKRW|Turkmenbashi
TM|TMTMZ|Termez
TN|TNARI|Ariana
TN|TNASH|Ashtart Terminal
TN|TNBIZ|Bizerte
TN|TNBJC|Borj Cedria
TN|TNCHB|Chebba
TN|TNDID|Didon
TN|TNDJE|Djerba
TN|TNGAE|Gabes
TN|TNHMM|Al Hammamat
TN|TNJAR|Jarjis
TN|TNKEB|Kebili
TN|TNKEM|Ksibet el Mediouni
TN|TNLGN|La Goulette Nord (Halqueloued)
TN|TNLSK|La Skhirra
TN|TNMAD|Mahdia
TN|TNMBA|Menzel Bourguiba
TN|TNOUD|Oudna
TN|TNRDS|Rades
TN|TNSFA|Sfax
TN|TNSLN|Soliman
TN|TNSUS|Sousse
TN|TNTAT|Tazerka Terminal
TN|TNTUN|Tunis
TN|TNTZE|Al Marsa
TN|TNZRZ|Zarzis
TO|TOHPA|Ha'apai
TO|TONEI|Neiafu
TO|TOPAN|Pangai
TO|TOTBU|Nuku'alofa
TR|TR9AK|Pasakoy
TR|TRADA|Adana
TR|TRADY|Yumurtalik
TR|TRAKB|Akcaabat
TR|TRAKC|Akcansa
TR|TRAKD|Akdeniz
TR|TRAKY|Akcay
TR|TRALA|Alanya
TR|TRALI|Aliaga
TR|TRAMA|Amasra
TR|TRAMR|Ambarli
TR|TRANA|Anamur
TR|TRAUT|Yenikoy-Autoport
TR|TRAYA|Ayancik
TR|TRAYD|Altinkum
TR|TRAYT|Antalya
TR|TRAYV|Ayvalik
TR|TRBBI|Beylerbeyi
TR|TRBBP|Baba Point
TR|TRBDM|Bandirma
TR|TRBEY|Beykoz
TR|TRBHN|Burhaniye
TR|TRBOG|Bogazagzi
TR|TRBOL|Bolu
TR|TRBOT|Botas
TR|TRBTS|Besiktas
TR|TRBUY|Buyukcukur
TR|TRBXN|Bodrum
TR|TRBZB|Bozburun
TR|TRBZC|Bozcaada
TR|TRBZI|Balikesir
TR|TRCAM|Camalti
TR|TRCES|Cesme
TR|TRCID|Cide
TR|TRCKZ|Canakkale
TR|TRCUB|Cubuklu
TR|TRDAR|Darica
TR|TRDAT|Datca
TR|TRDIK|Dikili
TR|TRDIL|Diliskelesi
TR|TRDRC|Derince
TR|TRDYL|Dortyol
TR|TREDI|Edirne
TR|TREDO|Edremit
TR|TRENE|Enez
TR|TRERE|Eregli
TR|TRERK|Erdek
TR|TREYP|Evyap Port /Kocaeli
TR|TRFAS|Fatsa
TR|TRFET|Fethiye
TR|TRFIN|Finike
TR|TRFOC|Foca
TR|TRFRZ|Firuzkoy
TR|TRGCA|Gokceada
TR|TRGCK|Gocek
TR|TRGEB|Gebze
TR|TRGEL|Gelibolu
TR|TRGEM|Gemlik
TR|TRGIR|Giresun
TR|TRGKV|Akcapinar
TR|TRGOR|Gorele
TR|TRGTA|Galata
TR|TRGUL|Gulluk
TR|TRGZE|Gerze
TR|TRHAR|Haramidere
TR|TRHAS|Haskoy
TR|TRHAY|Haydarpasa
TR|TRHER|Hereke
TR|TRHIS|Hisaronu
TR|TRHOP|Hopa
TR|TRIDM|Isdemir
TR|TRIDS|Icdas Jetty
TR|TRIGN|Igneada
TR|TRINE|Inebolu
TR|TRISK|Iskenderun
TR|TRIST|Istanbul
TR|TRIZM|Izmir
TR|TRIZT|Izmit, TR
TR|TRKAR|Kartal
TR|TRKAS|Kas
TR|TRKBS|Kabatas
TR|TRKBY|Karacabey
TR|TRKFK|Kefken
TR|TRKFZ|Korfez
TR|TRKKY|Karakoy/Istambul
TR|TRKMR|Kemer
TR|TRKMX|Kumport
TR|TRKN2|Konak
TR|TRKOC|Kusukkuyu
TR|TRKPE|Kartepe
TR|TRKRB|Karabiga
TR|TRKRS|Karasu
TR|TRKRT|Karatas
TR|TRKSP|Port of Karasu
TR|TRKUS|Kusadasi
TR|TRLMA|Limas
TR|TRM47|Nusaybin
TR|TRMAD|Mardas
TR|TRMAL|Maltepe
TR|TRMER|Mersin
TR|TRMFZ|Mersin-Free Zone
TR|TRMIM|Mimarsinan
TR|TRMPT|Marport
TR|TRMRA|Marmara Adasi
TR|TRMRM|Marmaris
TR|TRMUD|Mudanya
TR|TRMVG|Manavgat
TR|TRNEM|Nemrut Bay
TR|TRODU|Odunluk
TR|TRORD|Ordu
TR|TRPEN|Pendik
TR|TRPLP|Poliport
TR|TRPZR|Pazar
TR|TRRIZ|Rize
TR|TRRZY|Rota-Izmit Bay
TR|TRSER|Serviburun
TR|TRSIC|Sinop
TR|TRSIL|Silivri
TR|TRSLE|Sile
TR|TRSRL|Saraylar
TR|TRSRS|Sariseki
TR|TRSSX|Samsun
TR|TRSUR|Surmene
TR|TRSUT|Sutluce
TR|TRTAS|Tasucu
TR|TRTEK|Tekirdag
TR|TRTGT|Toros Gubre Terminal, Gubre
TR|TRTIR|Tirebolu
TR|TRTUR|Turan
TR|TRTUT|Tutunciftlik
TR|TRTUZ|Tuzla
TR|TRTZX|Trabzon
TR|TRUNY|Unye
TR|TRURL|Urla
TR|TRUSK|Uskudar
TR|TRVAK|Vakfikebir
TR|TRYAL|Yalova
TR|TRYAR|Yarimca
TR|TRYIK|Yesilovacik
TR|TRYPO|Yilport
TR|TRZEY|Zeytinburnu
TR|TRZON|Zonguldak
TT|TTCHA|Chaguaramas
TT|TTCHV|Charlotteville
TT|TTCLA|Claxton Bay
TT|TTCRN|Carenage
TT|TTCVA|Couva
TT|TTFPT|Saint Mary's, TT
TT|TTFRE|Freeport, TT
TT|TTGUA|Guayaguayare
TT|TTLAB|La Brea (Brighton)
TT|TTPLY|Plymouth, TT
TT|TTPOS|Port-of-Spain
TT|TTPTF|Point Fortin
TT|TTPTG|Point Galeota
TT|TTPTP|Pointe a Pierre
TT|TTPTS|Point Lisas
TT|TTSCA|Scarborough/Tobago
TT|TTSFE|San Fernando, TT
TT|TTTEM|Tembladora
TV|TVFUN|Funafuti
TW|TWAPG|An Ping
TW|TWBAL|Bali, TW
TW|TWBDA|Budai
TW|TWHOP|Hoping, TW
TW|TWHTC|Hsin-t'ien
TW|TWHUK|Hukou, TW
TW|TWHUN|Hualien
TW|TWKEL|Keelung (Chilung)
TW|TWKHH|Kaohsiung
TW|TWLGM|Lung-men
TW|TWMAL|Mai-Liai
TW|TWMLI|Mai-liao
TW|TWNAN|Nantou
TW|TWSHL|Sha-lun
TW|TWSUO|Suao
TW|TWTNN|Tainan
TW|TWTPE|Taipei
TW|TWTTT|Taitung
TW|TWTXG|Taichung
TW|TWTYN|Taoyuan
TW|TWWTU|Wu-tu
TW|TWYGE|Ying-Ge
TW|TWYLN|Yunlin
TZ|TZDAR|Dar es Salaam
TZ|TZIKW|Ikwiriri
TZ|TZKAG|Kagera
TZ|TZKIK|Kilwa Kivinje
TZ|TZKIM|Kilwa Masoko
TZ|TZLDI|Lindi, TZ
TZ|TZMIC|Michiuja
TZ|TZMIK|Mikindani
TZ|TZMKO|Mkokotoni, Zanzibar
TZ|TZMOH|Mohoro
TZ|TZMTS|Mtsora
TZ|TZMWZ|Mwanza
TZ|TZMYW|Mtwara
TZ|TZPAN|Pangani
TZ|TZPMA|Pemba, TZ
TZ|TZRIJ|Rijiju
TZ|TZSAM|Samanga
TZ|TZTGT|Tanga
TZ|TZTKQ|Kigoma
TZ|TZZNZ|Zanzibar
UA|UABGD|Bilhorod-Dnistrovskyi
UA|UADSK|Svitlovodsk
UA|UAERD|Berdiansk
UA|UAILK|Chornomorsk
UA|UAIZM|Izmail
UA|UAKHE|Kherson
UA|UAKIA|Kiliia
UA|UAMPW|Mariupol
UA|UANLV|Mykolaiv
UA|UAOCH|Ochakiv
UA|UAOCT|Olviia
UA|UAODS|Odesa
UA|UARNI|Reni
UA|UASKD|Skadovsk
UA|UAUDY|Ust-Dunaisk/Vylkove
UA|UAVYL|Vylkove
UA|UAYUZ|Pivdennyi
UA|UAZPR|Zaporizhzhia
UG|UGJIN|Jinja
UG|UGMKN|Galiraya
UG|UGYMB|Yumbe
UM|UMAWK|Wake Island
UM|UMJON|Johnston Atoll
UM|UMMDY|Midway Islands
US|US2BY|Ballston Lake
US|US2OG|South Ogden
US|US2PA|Clearville
US|US2SI|Sinton
US|US2TO|Clifford Township
US|US2TT|Cottrellville
US|US3BR|Berry Creek
US|US3DC|Westwood
US|US3DU|Victor
US|US3DV|Ulupalakua
US|US3OL|Wellfleet
US|US3SD|Mabscott
US|US3TR|Vineburg
US|US3TU|West Newton
US|US3VC|Outlook
US|US3WA|Lyle
US|US4CP|Captiva
US|US4HE|East Fairfield
US|US4NJ|New Era
US|US4NM|Ponce de Leon
US|US4TP|Ulm, US
US|US4WR|West Glocester
US|US5BL|Laurence Harbor
US|US5MN|Hardwick
US|US6ER|Lake Saint Louis
US|US6TT|Saint Pete Beach
US|US7AL|Detroit, US
US|US7BA|Speedwell
US|US7CA|Penn Valley
US|US7OL|Sea Cliff
US|US7SD|Lowden
US|US7YT|Lynnfield
US|US8DC|Woodacre
US|US8DD|Ranchos de Taos
US|US8MN|Orcutt
US|US8PR|Zamora
US|US8QA|Vallecito
US|US8TT|Woodbury
US|US8UY|Waldo
US|US8XC|Woodmere, US
US|US8XD|Woodmere, US 8XD
US|US8YI|Tres Pinos
US|US999|Waterville
US|US99W|East Windsor
US|US9AI|Waianae, US
US|US9CP|Chapman
US|US9DK|Penngrove
US|US9IU|Point Reyes Station
US|US9OH|Moreland Hills
US|US9QA|Umpqua
US|US9WA|Hoodsport
US|USA22|Ashville
US|USA8C|Accord
US|USAA2|Alabama Pt.
US|USAA9|South Mills
US|USAAF|Apalachicola
US|USAB3|Aberdeen, US
US|USABC|Port Hadlock
US|USACC|Raymond
US|USACJ|South Bend
US|USACQ|Ancram
US|USADQ|Kodiak
US|USAEK|Aberdeen, US AEK
US|USAEO|Calverton
US|USAEZ|Armstrong
US|USAF5|Afton
US|USAFA|Alstead
US|USAFH|Bath, US
US|USAFK|Afognak
US|USAFM|Bingham
US|USAFV|Battenville
US|USAFW|Webster, Harris
US|USAGQ|Algonquin
US|USAGV|Autaugaville
US|USAHU|Alachua
US|USAHZ|Atlantic Highlands
US|USAKJ|Oak Grove
US|USAL3|Alliance
US|USAL5|Delta, US
US|USAL7|Aldie
US|USALB|Albany, US
US|USALC|Amelia City
US|USAMF|Amagansett
US|USAMG|Cambridge, US
US|USANC|Anchorage
US|USANP|Annapolis
US|USANW|Avon
US|USAOU|Avalon
US|USAPY|Alpine
US|USAQJ|Maltby
US|USAQQ|Camden, US
US|USAQW|Abbottstown
US|USAR5|Damascus
US|USARB|Ann Arbor
US|USASF|Ashtabula
US|USASS|Ware Shoals
US|USAST|Astoria
US|USASX|Ashland
US|USASZ|Sumiton
US|USATR|Atreco
US|USATW|Appleton
US|USATX|Allenstown
US|USAV9|Averill Park
US|USAVD|Avondale, US
US|USAWS|Newcastle, US
US|USAWY|Gallaway
US|USAXR|Alexandria
US|USAXZ|Andover
US|USAY5|Laytonville
US|USAY7|Mayville
US|USAZL|Azle
US|USB27|Bolinas
US|USB2N|Brinnon
US|USB2V|Buena Vista
US|USB44|Bellbrook
US|USB7S|Bridgewater, US
US|USBA3|Belfair
US|USBA7|Balmorhea
US|USBAL|Baltimore, US
US|USBAY|Bayonne, US
US|USBB8|Broad Brook
US|USBBA|Bethany Beach
US|USBCG|Boca Grande, US
US|USBCH|Brushvale
US|USBCI|Berlin, US
US|USBCL|Beulaville
US|USBCM|Bruceton Mills
US|USBCW|Brewster
US|USBD3|Beaver Dam
US|USBDB|Bridgeport, US
US|USBDE|Baudette
US|USBDR|Bridgeport, US BDR
US|USBDS|Biscoe
US|USBE8|Belle Harbor
US|USBEL|Belfast, US
US|USBEX|Bethlehem, US
US|USBF6|Bonners Ferry
US|USBFJ|Briarcliff Manor
US|USBFO|Beaufort, US
US|USBFY|Buckeye Lake
US|USBG7|Barnegat
US|USBGR|Bangor, US
US|USBHB|Bar Harbor
US|USBHC|Bridgehampton
US|USBHF|Brandon
US|USBHI|Bruce
US|USBHJ|Burlington, US
US|USBI2|Beaver Island
US|USBI8|Blount Island
US|USBKO|Becker
US|USBKQ|Brooksville
US|USBLI|Bellingham
US|USBM3|Bromley
US|USBM4|Brevort
US|USBMH|Sandoval
US|USBN9|Battle Ground
US|USBNA|Nashville, US
US|USBNB|Burns Harbor
US|USBNC|Benicia
US|USBNH|Burnham
US|USBNI|Burnsville
US|USBNP|Brayton Point
US|USBOC|Brooklyn, US
US|USBOS|Boston, US
US|USBOY|Brooklyn/New York
US|USBPT|Beaumont
US|USBPV|Belhaven
US|USBRA|Bradwood
US|USBRO|Brownsville, US
US|USBS9|Bushkill
US|USBSM|Big Sandy
US|USBTH|Bath, US BTH
US|USBTR|Baton Rouge
US|USBTV|Burlington, US BTV
US|USBU2|Butte Meadows
US|USBUF|Buffalo, US
US|USBUI|Butler, US
US|USBUJ|Butler, US BUJ
US|USBUP|Bucksport
US|USBV6|Blairesville
US|USBV8|Brownsville, US BV8
US|USBVV|Berryville
US|USBW5|New Brockton
US|USBWB|Brownsburg
US|USBWH|Bigelow
US|USBYZ|Boyne City
US|USBZJ|Bethel
US|USBZZ|Blacklick
US|USC25|Connelly Springs
US|USC35|Cornville
US|USC3A|Kensington
US|USC3B|Cedar Bluffs
US|USC4H|Castle Hills
US|USC4N|Clinton, US
US|USC55|Cochise
US|USC74|Crimora
US|USC8T|Creston
US|USCA3|Chatham, US
US|USCAP|Capitan
US|USCBD|Cambridge, US CBD
US|USCBS|Centerburg
US|USCBT|Clinton, US CBT
US|USCC2|Cape Coral
US|USCC8|Chesapeake City
US|USCCJ|Cape Charles
US|USCCS|Cave City
US|USCCT|Calvert City
US|USCD4|Coronado
US|USCDD|Camden, US CDD
US|USCDE|Camden, US CDE
US|USCDF|Candler
US|USCDU|Cedar Lake
US|USCDV|Cordova
US|USCDY|Conneaut
US|USCDZ|Caledonia
US|USCEC|Crescent City
US|USCFF|Cherryfield
US|USCFG|Chesterfield
US|USCG4|Clarksburg
US|USCGE|Cambridge, US CGE
US|USCGF|Cape May
US|USCGJ|Cerro Gordo
US|USCGP|Capitola
US|USCGW|Chickasaw
US|USCGX|Carthage, US
US|USCHI|Chicago
US|USCHS|Charleston, US
US|USCHT|Chester, US
US|USCI6|Chimayo
US|USCIB|Casselberry
US|USCJ8|Cortland
US|USCJC|Chinook
US|USCJO|Caro
US|USCK2|Cobbs Creek
US|USCK9|Cockrell Hill
US|USCKG|Cherokee
US|USCKI|Catalina Island, US
US|USCLA|Claymont
US|USCLE|Cleveland, US
US|USCLM|Port Angeles
US|USCLQ|Chalmette
US|USCLY|Clayton, US
US|USCM9|Carrier Mills
US|USCMU|Cameron
US|USCN3|Clayton, US CN3
US|USCNM|Carlsbad
US|USCO3|Claremont, US
US|USCO9|Copper Canyon
US|USCOB|Coos Bay
US|USCOJ|Cochranton
US|USCP6|Cove Point
US|USCPT|Carpinteria
US|USCR5|Chester, US CR5
US|USCRB|Carrabelle
US|USCRM|Crockett
US|USCRP|Corpus Christi
US|USCRW|Charleston, US CRW
US|USCS4|Saint Clair Shores
US|USCS6|Coxsackie, Greene
US|USCSF|Carteret
US|USCSJ|Carlisle, US
US|USCU2|Clute
US|USCU6|Colesburg
US|USCUM|Canaan
US|USCUQ|Caney
US|USCUU|Cannelton
US|USCUZ|Carlisle, US CUZ
US|USCVG|Cincinnati
US|USCVI|Cape Vincent
US|USCWF|Centerville, US
US|USCWQ|Center Valley
US|USCWU|Carroll
US|USCWW|Clarkesville
US|USCWX|Cleveland, US CWX
US|USCWZ|Clinton, US CWZ
US|USCXV|Clover, US
US|USCY2|The Colony
US|USCYI|Cloverdale
US|USCZI|Cassopolis
US|USD5W|Dagsboro
US|USDA8|Dauphin
US|USDAV|Davenport, US
US|USDBQ|Dubuque
US|USDC6|Dallas Center
US|USDCB|DeKalb
US|USDCI|Delaware City
US|USDCY|Dill City
US|USDD6|Linden Hill
US|USDDR|Darien
US|USDE3|Deridder
US|USDE5|Depue
US|USDEC|Decatur
US|USDET|Detroit, US DET
US|USDFU|Dunnellon
US|USDGE|Chenango Bridge
US|USDHA|Daphne
US|USDHB|Bodega Bay
US|USDIA|Adrian
US|USDIJ|Delhi, US
US|USDIV|Cedar River
US|USDKH|Old Rock Hill
US|USDKK|Dunkirk
US|USDLH|Duluth
US|USDM4|Diamondville
US|USDN2|Del Norte
US|USDNE|Dane
US|USDOG|Douglas, Allegan
US|USDP5|Deer Park, US
US|USDPH|Doniphan
US|USDR3|Drytown
US|USDRW|De Pere
US|USDSH|Deshler, US
US|USDSL|Donalsonville
US|USDSM|Des Moines
US|USDSR|Deshler, US DSR
US|USDST|Adamston
US|USDT4|De Tour Village
US|USDTC|Delta, US DTC
US|USDTP|Portland, US
US|USDTT|Detroit, US DTT
US|USDU3|Dunmore
US|USDU5|De Funiak Springs
US|USDUH|Duxbury
US|USDUP|Dupo
US|USDUT|Dutch Harbor
US|USDVA|Delevan
US|USDVN|Davenport, US DVN
US|USDVQ|Delmont
US|USDVT|Davant
US|USDVV|Davisville
US|USDWD|Deerwood
US|USDWQ|Downsville
US|USDWX|De Witt
US|USDXX|Old Brookville
US|USDY2|Dayton
US|USDZM|Dorchester, US
US|USE2D|Eddington
US|USE2L|East Lake
US|USE2T|Etna
US|USE3K|Elk Horn
US|USE5P|Deep Gap
US|USEAZ|Mechanic Falls
US|USEB4|Elbert
US|USEBZ|Ellabell
US|USECH|East Chicago
US|USECP|El Campo
US|USECR|Spencer, US
US|USEDL|Allendale
US|USEDV|Eddyville
US|USEE8|Freeport, US
US|USEFN|East Freetown
US|USEFS|Etiwanda
US|USEGH|Effingham
US|USEHI|El Dorado Hills
US|USEHL|Bethlehem, US EHL
US|USEIE|Bernie
US|USEIF|Madeira Beach
US|USEJK|Macks Creek
US|USEKA|Eureka
US|USEKB|East Keansburg
US|USEKI|Elkhart
US|USEKT|Elkton, US
US|USEKZ|Elkton, US EKZ
US|USEL3|Ellwood
US|USEL4|Elmer
US|USELS|El Segundo
US|USEM4|Emigrant Gap
US|USEM7|East Machias
US|USEMG|Emmetsburg
US|USEMY|Emery
US|USEN5|Ennice
US|USENW|Kenosha
US|USEOG|East Orange
US|USEOM|Welcome, US
US|USEOW|Edmonds
US|USEOY|Eloy
US|USEPA|Earl Park
US|USEPE|Empire
US|USEPM|Eastport
US|USEPY|East Point
US|USEQ4|East Lansing
US|USEQE|East Dubuque
US|USEQW|Elwood
US|USEQZ|Ellport
US|USER2|Elk River
US|USERE|Earl
US|USERI|Erie, US
US|USERN|Clermont
US|USERY|Elroy
US|USESC|Escanaba
US|USESG|Estero
US|USETI|Centerville, US ETI
US|USETT|Etter
US|USETW|Edgartown
US|USEU3|Leucadia
US|USEUD|Eudora
US|USEUU|Placida
US|USEV6|Eden, US
US|USEV7|Evendale
US|USEVV|Evansville
US|USEWB|Fall River-New Bedford Apt
US|USEWB|New Bedford-Fall River Apt
US|USEWG|Clearwater, US
US|USEWO|Bellwood
US|USEWR|Newark, US
US|USEYW|Key West
US|USF2S|Fawnskin
US|USFA2|Felda
US|USFA3|Farmington
US|USFAI|Fairbanks
US|USFAU|Franklin Furnace
US|USFAV|Fall River, US
US|USFBF|Flagler Beach
US|USFCC|Forest City
US|USFCV|Francesville
US|USFDE|Fredericksburg
US|USFDF|Fairfield, US
US|USFEB|Fernandina Beach
US|USFEL|Fellsmere
US|USFFO|Buffalo, US FFO
US|USFGQ|Farmingville
US|USFGX|Fairfield, US FGX
US|USFH2|Fair Haven
US|USFI3|Fiddletown
US|USFI7|Fleming Island
US|USFIK|Fishkill
US|USFJY|Deer Park, US FJY
US|USFL8|Bal Harbour
US|USFLL|Fort Lauderdale
US|USFLZ|Florence, US
US|USFMU|Fairmount
US|USFMW|Fairmont, Will
US|USFNB|Freeland
US|USFNE|Florence, US FNE
US|USFNF|Frankfort
US|USFO9|Forestville, US
US|USFOB|Fort Bragg
US|USFOC|Port Fourchon
US|USFPL|Fair Play
US|USFPO|Freeport, US FPO
US|USFPR|Fort Pierce
US|USFPT|Fairport Harbor Village
US|USFR6|Four Oaks
US|USFSP|Friendship
US|USFSQ|Forest Dale
US|USFSY|Falls City
US|USFTA|Forest Park
US|USFTC|Fort Calhoun
US|USFTM|Fort Monmouth
US|USFU7|Sanford, US
US|USFVP|Fairview Park
US|USFVR|Fort Recovery
US|USFW2|Floodwood
US|USFWZ|Green Town
US|USFZZ|Freedom
US|USG2H|Glendale Heights
US|USG44|Garden Valley
US|USG77|Griswold
US|USG8Y|Guy
US|USGA7|Garrison
US|USGAJ|Bagley
US|USGBC|Gibson City
US|USGBV|Garberville
US|USGCA|Golconda
US|USGCL|Coolidge
US|USGDJ|Guildhall
US|USGDR|Gardiner, US
US|USGEB|Greenboro
US|USGEZ|Gilbertville
US|USGG2|Gallatin Gateway
US|USGGE|Georgetown, US
US|USGHC|Grays Harbor City
US|USGHE|Ghent
US|USGHN|Grand Haven
US|USGID|Gideon
US|USGJQ|Glen Ridge
US|USGKX|Glenwood
US|USGLA|Goldendale
US|USGLC|Gloucester City
US|USGLH|Greenville, US
US|USGLO|Gloucester, US
US|USGLS|Galveston
US|USGM2|Gypsum
US|USGME|Edgemere
US|USGNC|Garner, US
US|USGNR|Garner, US GNR
US|USGNS|Greenwood, Guernsey
US|USGOH|Goshen, US
US|USGON|Groton-New London Apt
US|USGON|New London-Groton Apt
US|USGOP|Good Hope
US|USGP2|Gosport, US
US|USGP4|Greenport
US|USGPT|Gulfport
US|USGPW|Grosse Point Woods
US|USGQJ|Big Stone City
US|USGQQ|Galion
US|USGRA|Grand Portage
US|USGRB|Green Bay
US|USGRR|Grand Rapids
US|USGRY|Gramercy
US|USGSF|Gales Ferry
US|USGSQ|Gasport
US|USGT4|Gary, US
US|USGT9|Gardendale
US|USGTG|Grovetown
US|USGUG|Guttenberg
US|USGUM|Gulfmex Lightering Area
US|USGVA|Gore
US|USGVB|Grover Beach
US|USGVR|Gansevoort
US|USGVZ|Gordonville, US
US|USGXH|Sag Harbor
US|USGXR|Gold River, US
US|USGYY|Gary, US GYY
US|USGZB|Grabill
US|USGZI|Granite City
US|USH2N|Hancock
US|USH4H|Howland Hook
US|USH8N|Hudson, US
US|USH99|Henderson, US
US|USH9R|Harris
US|USH9S|Walnut Shade
US|USHA7|Haleiwa
US|USHAH|Hahnville
US|USHB3|Harrisburg
US|USHB4|Harbor Beach
US|USHBK|Hoboken, US
US|USHCO|Hickory Creek
US|USHEZ|Natchez
US|USHG2|Hastings, US
US|USHGU|Huguenot
US|USHGW|Huntington Woods
US|USHH7|Southhaven
US|USHHK|Ho-Ho-Kus
US|USHHT|Harwood Heights
US|USHID|Hidalgo
US|USHIF|Hill Air Force Base
US|USHJD|Sugar City
US|USHJS|Harbor Island
US|USHKG|Hickory Grove, York
US|USHL5|Havelock
US|USHLJ|Halls
US|USHLM|Holland
US|USHM3|Hickman
US|USHM4|Herculaneum
US|USHM7|Hamilton, US
US|USHMR|Hamer
US|USHN9|Huron
US|USHNL|Honolulu
US|USHNS|Haines
US|USHO7|Hooper
US|USHOM|Homer, US
US|USHOR|Homer, US HOR
US|USHOU|Houston
US|USHPY|Baytown
US|USHQ2|Cold Spring Harbor
US|USHQJ|Washington, US
US|USHR3|Hampton Roads Pt
US|USHR4|Hector
US|USHR5|Hilger
US|USHRM|Hollister
US|USHRQ|High Ridge
US|USHS2|Hackensack
US|USHS3|Harbor Springs
US|USHS6|Hallstead
US|USHSF|Hudson, US HSF
US|USHU8|House Springs
US|USHV2|Hughesville
US|USHVG|Highland Village
US|USHVN|New Haven, US
US|USHWJ|Black Hawk
US|USHWN|Hagerstown
US|USHWX|Hewlett
US|USHXD|Cumberland
US|USHXF|Hungerford
US|USHXG|Hardinsburg
US|USHXK|Haiku
US|USHXU|Hercules
US|USHZA|Saint Henry
US|USHZZ|Hawesville
US|USIA2|Manning, US
US|USIA3|Onawa
US|USIAB|Addison
US|USIAM|Miamisburg
US|USICH|Nicholls
US|USIEG|Ingleside, US
US|USIFL|Island Falls
US|USIFT|Clifton
US|USIGS|Big Stone
US|USIIM|Williamston
US|USIIW|Williams
US|USIJM|Benton City
US|USILG|Wilmington, US
US|USILM|Wilmington, US ILM
US|USILW|Eleanor
US|USINL|International Falls
US|USINV|Madisonville
US|USINX|Mosinee
US|USIO2|Indian Orchard
US|USIOA|Arion
US|USIOH|South Willamsport
US|USIOR|Samoa
US|USIPR|Millport
US|USIPX|Ship Island
US|USIR2|Indian River City
US|USIS3|City Island
US|USITN|Smithton
US|USITO|Hilo
US|USITV|Pittsville
US|USIUH|Clendenin
US|USIUK|Iuka
US|USIVA|Isle
US|USIVG|Incline Village
US|USIVK|Irvine, US
US|USIWO|Birchwood
US|USIYH|Miami Beach
US|USIZK|Renick
US|USJ3C|Jacksonville, US
US|USJA2|Jamaica
US|USJAM|Jackman
US|USJAX|Jacksonville, US JAX
US|USJAY|Jay
US|USJBG|Johnsburg
US|USJBK|Berkeley
US|USJCQ|Warrensburg
US|USJCX|Jacinto City
US|USJDT|Port Laudania
US|USJE2|Jefferson Hills
US|USJE7|Renville
US|USJEC|Jersey City
US|USJFZ|Jefferson
US|USJHO|District Heights
US|USJJQ|Meadows of Dan
US|USJKF|Jakolof Bay
US|USJMB|Jamesburg
US|USJMC|Sausalito
US|USJMX|Climax
US|USJNP|Newport Beach
US|USJNU|Juneau
US|USJO4|Saint Johns
US|USJOA|Johnson
US|USJON|Jonesport
US|USJPY|Jamesport
US|USJQJ|Santa Rosa Beach
US|USJQK|Jacksboro
US|USJQQ|Concord
US|USJS3|Jackson
US|USJSA|Judsonia
US|USJSY|Saint James City
US|USJUK|Jenks
US|USJUY|Pembroke, US
US|USJVL|Janesville
US|USJWQ|West Milton
US|USJWY|Frenchtown
US|USJYR|Argyle
US|USK99|Knob Noster
US|USKA7|Kailua
US|USKAB|Kiska Harbour
US|USKAG|Kaguyak
US|USKAJ|Land O'Lakes
US|USKAY|Kaysville
US|USKCK|Kansas City, US
US|USKDC|John F Kennedy Space Center/Cape Canaveral
US|USKE7|Kenwood
US|USKGM|Kings Mills
US|USKHB|Keego Harbor
US|USKHW|Eleele
US|USKIH|Kihei
US|USKIS|Kiska Island
US|USKJH|Washington, US KJH
US|USKKV|Miami River
US|USKL9|Kahuku
US|USKLS|Kelso
US|USKMR|Kenmore
US|USKPP|Koppel
US|USKQC|Cheshire
US|USKSH|Hooksett
US|USKTN|Ketchikan
US|USKTT|Kitty Hawk
US|USKTZ|Keota
US|USKU4|Kendall Park
US|USKUB|Kuluk Bay
US|USKW2|Konawa
US|USKW7|Kawkawlin
US|USKWM|King William
US|USKWU|Kewaunee
US|USKXK|Kittery
US|USKYP|Keyport
US|USL2D|Little Deer Isle
US|USL2P|Lighthouse Point
US|USL3Y|West Grove
US|USL54|Lanesville
US|USL55|Collegeville
US|USL5A|Lagunitas
US|USL99|Centerville, US L99
US|USL9G|LaGrange
US|USL9K|Longboat Key
US|USLA2|Lake Arrowhead
US|USLAT|Los Alamitos
US|USLAX|Los Angeles
US|USLB2|Lubec
US|USLB9|Lansdowne-Baltimore
US|USLBQ|Calabash
US|USLC2|Loup City
US|USLCF|Leitchfield
US|USLCH|Lake Charles
US|USLCJ|Long Branch
US|USLDK|Baldwin
US|USLDM|Ludington
US|USLE3|Lake Elsinore
US|USLEQ|Lewis Center
US|USLG2|Lake George
US|USLGB|Long Beach
US|USLGK|La Grange
US|USLGZ|La Grange Highlands
US|USLH7|Lenard Harbour
US|USLHK|Little Hocking
US|USLIB|Liberty
US|USLIZ|Limestone
US|USLLB|Lino Lakes
US|USLLC|Leland
US|USLLJ|Gordonville, US LLJ
US|USLLM|Stillmore
US|USLLU|Los Lunas
US|USLMY|Lemay
US|USLN5|Linnton
US|USLO7|Lodi
US|USLO8|Louisiana Offshore Oil Port (Loop)
US|USLO9|Loop Terminal
US|USLOG|Longview
US|USLOR|Lorain
US|USLP2|Lupton
US|USLPQ|Lake Park, US
US|USLR3|Little River
US|USLRC|Long Reach
US|USLRP|Lake Orion
US|USLS4|Lakeshore, US
US|USLTG|Little Genesee
US|USLTZ|Lutz
US|USLU7|Lake Huntington
US|USLU8|Port Of South Louisiana
US|USLUF|Blue Earth
US|USLUI|Louisville
US|USLUU|Le Sueur
US|USLVU|Lawrenceburg
US|USLW5|Lawton
US|USLWD|Lewisport
US|USLWE|Lawrence, US
US|USLWM|Lawrence, US LWM
US|USLWY|Lowell
US|USLX8|Spillville
US|USLXQ|Llano
US|USLXW|Blawnox
US|USLYM|Lynn Haven
US|USLYR|Lyerly
US|USLZC|Lancaster, US
US|USLZV|Landing
US|USM2B|Milburn
US|USM2P|Midway Park
US|USM2S|Osceola
US|USM44|Middletown
US|USM47|Molena
US|USM4I|Miami Shores
US|USM4U|Turners Falls
US|USM4X|Monroe
US|USM5V|Morrisonville
US|USM8N|Mendon
US|USM9O|Monmouth Beach
US|USMAH|Marcus Hook
US|USMCD|Mackinac Island
US|USMCR|Manchester, US
US|USMD5|Meredith
US|USMEM|Memphis
US|USMES|Minneapolis
US|USMF6|McFarland
US|USMG5|Malaga, US
US|USMGF|Melvindale
US|USMGQ|Mount Gilead
US|USMH2|Marblehead
US|USMH8|Manhasset
US|USMI3|Calcite
US|USMIA|Miami
US|USMKC|Kansas City, US MKC
US|USMKE|Milwaukee
US|USMKG|Muskegon
US|USMKI|Mukilteo
US|USMKJ|McKees Rocks
US|USMKW|Mill Creek
US|USMKZ|Mukwonago
US|USMN5|Menemsha
US|USMNH|Manhattan/New York
US|USMOB|Mobile
US|USMP2|Mauckport
US|USMP5|Machesney Park
US|USMP7|Mediapolis
US|USMPP|Morgans Point
US|USMR2|Marseilles
US|USMRH|Morehead City
US|USMRQ|Milford
US|USMRT|Morristown
US|USMS6|Mims
US|USMSY|New Orleans
US|USMT5|Milton
US|USMT6|Mentone
US|USMTK|Mount Carmel
US|USMTM|Metlakatla
US|USMTW|Manitowoc
US|USMU4|Mountain
US|USMW3|Moscow
US|USMW4|Millwood
US|USMXP|Meraux
US|USMY3|Monterey
US|USMY6|Mayo
US|USMYC|Mystic
US|USMYG|Myrtle Grove
US|USN2R|North Houston
US|USN3E|Goehner
US|USN4B|North Beach
US|USN5B|Niobrara
US|USN5T|New Tripoli
US|USN8P|Neponset
US|USN99|North Bay Village
US|USNAK|Natick
US|USNAU|North Augusta
US|USNB4|Neets Bay
US|USNBD|New Bedford
US|USNBL|New Bloomfield
US|USNCM|Norco
US|USNCX|Norcross
US|USNCY|New Caney
US|USNDA|Neodesha
US|USNDB|North Dartmouth
US|USNE5|Shelby
US|USNED|New London, US
US|USNEJ|Necedah
US|USNEW|Destrehan
US|USNFE|Newfane
US|USNFR|New Freedom
US|USNGZ|Alameda
US|USNH2|New Haven, US NH2
US|USNHM|Northampton
US|USNHN|New Hudson
US|USNHQ|North Hartland
US|USNI2|Norman
US|USNIJ|Nawiliwili
US|USNIX|Nixon
US|USNJF|Fairton
US|USNJQ|Terrebonne
US|USNK3|Noank
US|USNKO|Anadarko
US|USNLI|New Lisbon
US|USNM2|New Martinsville
US|USNMA|Marshall, US
US|USNMH|Champlin
US|USNNS|Newport News
US|USNOQ|Nelsonia
US|USNOW|Norwell
US|USNOZ|Newport, US
US|USNP7|New Enterprise
US|USNPC|Neptune City
US|USNPO|Newport, US NPO
US|USNPT|Newport, US NPT
US|USNPX|New Providence
US|USNQH|Annisquam Harbour
US|USNQV|New London, US NQV
US|USNQZ|North Rose
US|USNRP|Newport, Perry
US|USNSB|New Smyrna Beach
US|USNSC|North Sioux City
US|USNSV|Mannsville
US|USNSX|New Castle
US|USNTD|Port Hueneme
US|USNTR|Norton Shores
US|USNTS|North Charleston
US|USNVA|Navarre
US|USNVV|Coconut Grove
US|USNW2|North Wildwood
US|USNWZ|Newington
US|USNXL|Norwood
US|USNXR|Gardiner, US NXR
US|USNXZ|Nesbit
US|USNY5|North Salem
US|USNYC|New York
US|USNYI|Stony Point, Rockland
US|USNYU|Nassau, US
US|USNYX|Nyack
US|USNZQ|Needmore
US|USO82|Odessa, US
US|USOAK|Oakland
US|USOAM|Ocean Gate
US|USOAX|Asotin
US|USOB2|Oak Bluffs
US|USOBC|Orange Beach
US|USOBI|Obion
US|USOC7|Ocoee
US|USOCP|Oceanport
US|USOCX|Ocean View
US|USODT|South Dartmouth
US|USOEG|Oregon
US|USOEN|Goshen, US OEN
US|USOFX|Colfax
US|USOGG|Kahului
US|USOGS|Ogdensburg
US|USOGY|Oglesby
US|USOI7|Three Oaks
US|USOIS|Meredosia
US|USOIT|Lolita
US|USOJL|Thenard
US|USOK9|Saint Louis, US
US|USOKV|Oakville, US
US|USOKX|Okemos
US|USOL2|Oleum
US|USOLM|Olympia
US|USOLS|Nogales
US|USOMA|Omaha
US|USOMD|Romoland
US|USOME|Nome
US|USOMM|Commerce Township
US|USOMU|Solomons
US|USOMW|Castile
US|USONA|Winona
US|USONG|Ontonagon
US|USOO9|Monmouth
US|USOOM|Bloomer
US|USOPB|Copan
US|USOR8|Glendale
US|USORF|Norfolk
US|USORH|Worcester
US|USOS3|Oskaloosa
US|USOSM|Selma
US|USOSV|Ottsville
US|USOSW|Oswego
US|USOSZ|Orca
US|USOT5|Ontario
US|USOTH|North Bend, US
US|USOTL|Ottawa Lake
US|USOTM|Ottumwa
US|USOV3|Osterville
US|USOW4|Point Wells
US|USOWB|Owensboro
US|USOXR|Oxnard-Ventura Apt
US|USOXR|Ventura-Oxnard Apt
US|USOYH|Boothbay Harbor
US|USOYY|Troy, US
US|USOZN|South Ozone Park
US|USP2L|Pleasant Lake
US|USP3N|Chappaqua
US|USP43|Priceville
US|USP64|Palmetto Bay
US|USP77|Panora
US|USP9O|Pinto Island
US|USPA2|Point Arena
US|USPA9|Greentown
US|USPAA|Pine Apple
US|USPAE|Everett
US|USPAH|Paducah
US|USPAL|Port Allen, US
US|USPAS|Pasadena
US|USPAY|Perth Amboy
US|USPB4|Pensacola Beach
US|USPB7|Cape Blanco
US|USPBE|Palatine Bridge
US|USPBI|West Palm Beach
US|USPCP|Patchogue
US|USPCV|Port Canaveral
US|USPDI|Port Madison
US|USPDX|Portland, US PDX
US|USPE2|Port Ewen
US|USPEA|Pearl Harbor
US|USPEB|Port Elizabeth
US|USPEF|Port Everglades
US|USPFN|Panama City
US|USPG8|Pound Ridge
US|USPGE|Pagedale
US|USPGH|Port Gamble
US|USPGL|Pascagoula
US|USPGQ|Puget Sound
US|USPGX|Pillager
US|USPGY|Spring Valley, San Diego
US|USPGZ|Palo Pinto
US|USPHL|Philadelphia
US|USPHN|Port Huron
US|USPI7|Pleasant Island
US|USPIE|Saint Petersburg
US|USPIS|Port Isabel, US
US|USPIT|Pittsburgh
US|USPIW|Pilottown
US|USPK3|Parks
US|USPKT|Parkton
US|USPLL|Port Allen, US PLL
US|USPLP|Pleasant Prairie
US|USPLU|Port Ludlow
US|USPLV|Port Lavaca
US|USPM3|Port Monmouth
US|USPM4|Port Morris, Bronx
US|USPM8|Pilot Mountain
US|USPME|Port Manatee
US|USPMV|Port MacKenzie
US|USPMZ|Palmertown
US|USPNJ|Port Newark
US|USPNS|Pensacola
US|USPO2|Port Orford
US|USPO7|Ponsford
US|USPO8|Pompton
US|USPOA|Port Arthur, US
US|USPOB|Port Bolivar
US|USPOD|Porterdale
US|USPOJ|Portage
US|USPOW|Port Washington
US|USPP3|Point Pleasant Beach
US|USPP4|Powells Point
US|USPP5|Point Conception
US|USPP9|Prospect, US
US|USPPS|Pennsauken
US|USPQM|Palm
US|USPQN|Pequannock
US|USPRS|Point Roberts
US|USPRY|Port Blakely
US|USPS3|Prairie du Sac
US|USPS6|Pearson
US|USPS9|Preston, US
US|USPSJ|Port Saint Joe
US|USPSL|Port San Luis
US|USPSM|Portsmouth, US
US|USPT7|Prichard
US|USPTJ|Port Jefferson
US|USPTM|Portsmouth, US PTM
US|USPVC|Provincetown
US|USPVD|Providence
US|USPWG|Paterson
US|USPWM|Portland, US PWM
US|USPWQ|Portland, US PWQ
US|USPWT|Bremerton
US|USPXD|South Padre Island
US|USPY6|Paisley
US|USPYB|Perryman
US|USPZH|Port Chicago
US|USQAC|Cato
US|USQAI|Clare, US
US|USQAP|Creekside
US|USQCB|Claysburg
US|USQCC|Chevy Chase
US|USQCH|Carthage, US QCH
US|USQCN|Coal Center
US|USQCQ|Chautauqua
US|USQCZ|Cozad
US|USQDM|Elmont
US|USQDQ|DeQuincy
US|USQDU|Lexington
US|USQDV|Devenscrest
US|USQDY|Dolgeville
US|USQEB|Edinboro
US|USQEI|Ewing
US|USQEO|Earlington
US|USQET|East Setauket
US|USQEV|Earlville
US|USQEW|Erwins
US|USQEY|Eakly
US|USQFA|Fort Davis
US|USQFC|Fairmont City, US
US|USQFI|Ferriday
US|USQFM|Farmington Hill
US|USQFU|Fort Lupton
US|USQFY|Fairmont City, US QFY
US|USQGB|Grand Blanc
US|USQGT|Garrett
US|USQGX|Goldthwaite
US|USQHA|Hatton
US|USQHE|Hooker
US|USQHG|Huger
US|USQHH|Ambrose Channel Light
US|USQHK|Hopkinton
US|USQHS|Mount Holly Springs
US|USQHT|Huber Heights
US|USQIL|Idabel
US|USQIM|Coldwater
US|USQIS|Inverness, US
US|USQJB|Jobstown
US|USQJC|Lake Park, US QJC
US|USQJZ|Scales Mound
US|USQKC|Kimberling City
US|USQKK|Keswick
US|USQKM|Ketchum
US|USQLF|Linn Creek
US|USQLH|Laurelville
US|USQLI|Loves Park
US|USQLO|Leonia
US|USQLR|Laureldale
US|USQLT|Loretto
US|USQLY|Lyles
US|USQMC|McLeansville
US|USQMK|Markleville
US|USQMM|Marne
US|USQMU|Mantua
US|USQMW|McCleary
US|USQNE|Newportville
US|USQNM|North Miami
US|USQNN|New Ipswich
US|USQNV|Nokesville
US|USQOA|Olyphant
US|USQOC|Port Orchard
US|USQOP|Oak Park
US|USQOR|Moravia, US
US|USQOT|Olton
US|USQPD|Poland
US|USQPH|Pocahontas
US|USQPM|Pamplin
US|USQPN|Peconic
US|USQPR|Port Eads
US|USQPS|Pine Bluffs
US|USQPX|Prosper
US|USQPY|Pine Plains
US|USQPZ|South Fallsburg
US|USQQN|River Ridge
US|USQQX|Steelton
US|USQR5|Grimes
US|USQRI|Burlison
US|USQRL|Erial
US|USQSG|Spring Green
US|USQSK|Saco
US|USQST|Stoystown
US|USQSW|South Walpole
US|USQTB|Tabor City
US|USQTF|Three Forks Junction
US|USQTH|Tomah
US|USQTI|Trinity
US|USQTN|Tornillo
US|USQTO|Tonica
US|USQTY|Terry
US|USQUI|Quincy
US|USQUS|Upper Saint Regis
US|USQWD|Waelder
US|USQWI|Fountain Hills
US|USQWL|Willimantic
US|USQWW|Wynnewood
US|USQXY|Browns Mills
US|USQYL|Loudonville
US|USQZJ|Windsor, US
US|USQZN|New Point
US|USR2V|Rockville
US|USR34|Rootstown
US|USR3O|Rollinsford
US|USR55|Rochelle
US|USR5W|Rowena
US|USR63|Rockport, US
US|USR88|Rio, US
US|USRA3|Forest Ranch
US|USRAC|Racine
US|USRAF|Ringle
US|USRAI|Rainier
US|USRAJ|Rotterdam, US
US|USRBO|Rancho Bernardo
US|USRC6|Rock Creek
US|USRCH|Richmond, US
US|USRCY|Rogers City
US|USRD4|Rodeo
US|USRDK|Red Oak
US|USRF5|Red Feather Lakes
US|USRG6|River Grove
US|USRGA|Baraga
US|USRGJ|Rivergate
US|USRGS|Rogers
US|USRH2|Rogers Haven
US|USRHG|Rancho Mirage
US|USRHY|Red Hill
US|USRI4|Port Richmond
US|USRIC|Richmond, US RIC
US|USRIM|Rimer
US|USRJQ|Roggen
US|USRJT|Roseton
US|USRKD|Rockland
US|USRKY|Rocky River
US|USRL5|Starlight
US|USRLT|Roosevelt
US|USRMA|Hermann
US|USRNN|Clarendon, US
US|USRO2|Santa Rosa Island
US|USROC|Rochester, US
US|USROJ|Ronks
US|USRP3|Rockport, US RP3
US|USRR6|Redwood Valley
US|USRRT|Warroad
US|USRSG|Rosenberg
US|USRSK|Rosiclare
US|USRUX|Barboursville
US|USRV4|Saddle River
US|USRV5|Riverdale
US|USRV9|Roseville
US|USRWC|Redwood City
US|USRWK|Berwick
US|USRWQ|Spencer, US RWQ
US|USRWX|Casselton
US|USRXF|Rexford
US|USRXO|Clearlake Oaks
US|USRXR|Fruitland, US
US|USRYF|Rocky Face
US|USRYK|Rockaway Parks
US|USRYN|Roslyn Heights
US|USS2B|Salemburg
US|USS3G|Spring Grove, US
US|USS44|Scio
US|USS4Y|Sarita
US|USS67|Saint Paul Park
US|USS7I|Sidney, US
US|USS7K|South Kingstown
US|USS7T|Saint Charles
US|USS7Y|Smyrna
US|USS8K|South Salt Lake
US|USS8T|Stony Point
US|USSA3|Saint Albans
US|USSA6|Santee
US|USSAB|Sabine
US|USSAC|Sacramento
US|USSAN|San Diego
US|USSAV|Savannah, US
US|USSBA|Santa Barbara
US|USSBB|Sabina
US|USSBQ|Ship Bottom
US|USSCK|Stockton, US
US|USSE3|Soap Lake
US|USSE4|Sedan
US|USSEA|Seattle
US|USSFO|San Francisco
US|USSFY|Springfield
US|USSG3|Spring Grove, US SG3
US|USSGI|Sterling
US|USSGN|Stonington
US|USSGY|Skagway
US|USSI2|Sledge Island
US|USSI7|Sierra Vista
US|USSIB|Silver Bay
US|USSJC|San Jose, US
US|USSK3|Summerland Key
US|USSK4|Smackover
US|USSKT|Stickney
US|USSKY|Sandusky, Erie
US|USSKZ|Saint Clair
US|USSLM|Salem
US|USSO9|Stookey
US|USSOD|Sodus Point
US|USSOH|South Haven
US|USSP2|Sagaponack
US|USSPQ|San Pedro, US
US|USSPT|South Saint Paul
US|USSR4|Shalimar
US|USSR9|Stansbury park
US|USSRE|Saint Rose
US|USSRN|Saranac
US|USSRP|Searsport
US|USSRU|Santa Cruz, US
US|USSS3|Somerset
US|USSSI|Brunswick
US|USSSM|Sault Sainte Marie
US|USST9|Saint George, US
US|USSTG|Saint George Island
US|USSTH|Saint Helens, US
US|USSTL|Saint Louis, US STL
US|USSTP|Saint Paul
US|USSTZ|Scottsdale
US|USSUL|Port Sulphur
US|USSUT|Sunny Point
US|USSUW|Superior
US|USSUX|Sioux City
US|USSXF|San Mateo
US|USSYP|Sandy Point
US|USSYR|Syracuse
US|UST2R|Trempealeau
US|UST5W|Tow
US|UST9X|Millican
US|USTA2|Talihina
US|USTA3|Tahuya
US|USTAJ|Alta Loma
US|USTAW|Matawan
US|USTB3|Tabor
US|USTBH|Atlantic Beach
US|USTBJ|Tanaga Bay
US|USTBW|Point Barrow
US|USTBZ|Tubac
US|USTC4|Town and Country
US|USTCH|Taconite Harbor
US|USTDI|Tatoosh Island
US|USTE8|Tyee
US|USTEP|Stephentown
US|USTFG|Trafalgar
US|USTFO|Stratford
US|USTFR|Transfer
US|USTFT|Taft
US|USTGB|Indian Mills
US|USTHF|Thompson Falls
US|USTHN|Athena
US|USTHU|Croton-on-Hudson
US|USTIE|Wolcottville
US|USTIS|Stillwater
US|USTIW|Tacoma
US|USTJB|Brilliant
US|USTJJ|Platte
US|USTK9|Stockett
US|USTKN|Tomkins Cove
US|USTL8|Tillson
US|USTLQ|Hilton, US
US|USTMM|Tamms
US|USTMN|Trumann
US|USTMZ|Tecumseh
US|USTNE|Tavernier
US|USTNI|Tunica
US|USTNV|Triangle
US|USTO3|Corralitos
US|USTOL|Toledo
US|USTOU|Saint Johnsville
US|USTOZ|Low Moor
US|USTP2|Tupper Lake
US|USTPA|Tampa
US|USTPC|Cape Carteret
US|USTPS|Thompson
US|USTPW|Thompsontown
US|USTQT|Tionesta
US|USTRK|Tamarac
US|USTRY|Troy, US TRY
US|USTS4|Chatsworth
US|USTSA|Savannah, US TSA
US|USTSI|Tishomingo
US|USTSL|Ten Sleep
US|USTSN|Fort Snelling
US|USTSO|Lost Hills
US|USTSX|Mauston
US|USTSZ|Bronston
US|USTT9|Tuscan
US|USTTS|Scottsville
US|USTTV|Tottenville, Staten Island
US|USTUB|Boutte
US|USTUV|Gertrude Cove
US|USTW2|Twin Lake
US|USTWD|Port Townsend
US|USTWM|Stewart, McLeod
US|USTWZ|Tarrytown
US|USTX3|Fairview
US|USTXQ|Noti
US|USTXT|Texas City
US|USTXU|Garden City
US|USTXX|Powderly
US|USTYY|East Troy
US|USU3V|Weybridge
US|USUA7|Laurelton
US|USUCR|Urbancrest
US|USUDC|Cumberland City
US|USUFG|Chesapeake
US|USUGE|Council Grove
US|USUGN|Waukegan
US|USUHI|Unity
US|USUHO|North Monmouth
US|USUIT|Susitna
US|USUKK|University Park
US|USULO|Bunola
US|USUMO|Cataumet
US|USUMQ|Mecosta
US|USUO4|Woodfin
US|USUQQ|Tulalip
US|USURE|Laurel
US|USURR|Port Murray
US|USUSA|Bourbonnais
US|USUSB|Curtis Bay, Baltimore
US|USUT2|Uniontown
US|USUTA|Tchula
US|USUTS|Saint Louis, US UTS
US|USUWC|Uwchland
US|USUWH|South Windham
US|USUXX|Uxbridge
US|USUXZ|Port Chester
US|USUYU|Staten Island
US|USV7X|Croxton
US|USVAN|Vancouver, US
US|USVAU|Augusta Springs
US|USVBE|Van Buren
US|USVDZ|Valdez
US|USVE9|Vermilion
US|USVED|Vineyard
US|USVFR|Ansonville
US|USVGS|Vanceburg
US|USVIR|Viroqua
US|USVIX|Viola
US|USVJ2|Villard Junction
US|USVKB|Vicksburg, US
US|USVKS|Vicksburg, US VKS
US|USVKY|Silver Grove
US|USVLS|Van Alstyne
US|USVMD|Vienna
US|USVN3|Venice
US|USVNT|Ventura
US|USVOT|Violet
US|USVOW|Stow
US|USVQV|Nashville, US VQV
US|USVR9|Augusta, US
US|USVRD|Riverside, US
US|USVSE|Riverside, US VSE
US|USVTD|Wilder
US|USVTP|Portville
US|USVTT|Lovettsville
US|USVVC|Terra Bella
US|USVVZ|Centre Hall
US|USVWR|Warren
US|USVXJ|Claves
US|USVZZ|Goochland
US|USW26|Willow Park
US|USW6T|Ceredo
US|USW9A|Washington Terrace
US|USWA4|Walsh
US|USWA7|Wakeman
US|USWAB|Washington, US WAB
US|USWBM|West Boylston
US|USWC4|Wicomico Church
US|USWCO|Welcome, US WCO
US|USWCP|Wicker Park
US|USWCW|Lake Waccamaw
US|USWDZ|Woodside
US|USWE2|Westerlo
US|USWEP|Westampton
US|USWEQ|West Allis
US|USWFB|Wolfeboro
US|USWG2|Waggaman
US|USWGB|Winnebago, Faribault
US|USWGX|Wingate
US|USWH7|Waianae, US WH7
US|USWKT|Whitakers
US|USWLQ|West Long Branch
US|USWMA|Wilma
US|USWMJ|Windham
US|USWMP|Whitmore Lake
US|USWMU|West Yarmouth
US|USWNF|Wisconsin Dells
US|USWNH|Wentworth
US|USWNK|Winooski
US|USWNS|Winsted
US|USWO4|Birnamwood
US|USWO7|Woodgate
US|USWOT|West Point
US|USWOV|Woodsville
US|USWPB|Wills Point
US|USWPF|Waterproof
US|USWPT|Westport, US
US|USWQA|Whitman
US|USWQU|Wauna Range
US|USWQZ|Wintersville
US|USWR3|West Portsmouth
US|USWR4|Wading River
US|USWRP|Winterthur
US|USWTN|Wilmington, US WTN
US|USWTU|Wartburg
US|USWU7|Walnut
US|USWUP|Waupaca
US|USWUR|Wurtland
US|USWUS|Williamsburg
US|USWVA|Water Valley
US|USWW9|Wadmalaw Island
US|USWWI|Weyauwega
US|USWXB|White Oak
US|USWXS|Wrightstown
US|USWY2|Wadley
US|USWY7|Weston
US|USWZS|Warsaw
US|USXAE|Camden, US XAE
US|USXAK|Alva
US|USXAM|Alma
US|USXAR|Starr
US|USXAS|Freeport, US XAS
US|USXBW|Webb City
US|USXEH|Erie, US XEH
US|USXFO|Fort Atkinson
US|USXKW|Kirkwood
US|USXLT|Locust
US|USXMY|Clallam Bay
US|USXNA|Sayreville
US|USXNW|New Madrid
US|USXOR|Oberlin
US|USXOT|Scott
US|USXPE|Perdue Hill
US|USXPG|Springville, Suffolk
US|USXPT|Portola Valley
US|USXPY|Cape Henry
US|USXRA|Ravena
US|USXRC|Rainbow City
US|USXRT|Rock Tavern
US|USXSD|Castle Island
US|USXSG|Sagola
US|USXSH|Shingle Springs
US|USXSI|Shelter Island
US|USXSJ|South Jordan
US|USXSK|Shaker Heights
US|USXSS|Cassville
US|USXSY|Short Hills
US|USXTE|Timmonsville
US|USXTK|Chetek
US|USXTM|Saint Thomas, US
US|USXTN|Tiburon
US|USXTR|West Rutland
US|USXTS|Tams
US|USXTY|Tuckahoe
US|USXUY|Mapleton
US|USXVB|Hawthorne
US|USXVN|Silverton
US|USXVR|Clover, US XVR
US|USXWE|White Lake
US|USXWO|Wolcott
US|USXWT|Whitestown
US|USXXL|Ladera Ranch
US|USXXO|Spotsylvania
US|USXXX|Mexico
US|USXXY|East Leroy
US|USXY2|Birmingham
US|USXYB|Byron
US|USXYS|Murrysville
US|USXYT|Wyatt
US|USXZA|Cedar Grove, US
US|USXZD|Frederick
US|USXZS|Mound House
US|USXZW|Willianstown
US|USYAN|Alanson
US|USYAO|Aurora
US|USYAS|Aransas Pass
US|USYAZ|Yazoo City
US|USYBD|Belden
US|USYBG|Bongards
US|USYBN|Boylston
US|USYBY|Bonifay
US|USYBZ|Bay City
US|USYCD|Cathedral City
US|USYCE|Carver
US|USYCG|Cedar Grove, US YCG
US|USYCK|Clatskanie
US|USYCP|Central Point
US|USYCU|Columbia Falls
US|USYCZ|Cadiz, US
US|USYDE|Dale, US
US|USYDO|Orondo
US|USYDP|Delhi, US YDP
US|USYEB|Ellenboro
US|USYEC|Winneconne
US|USYEJ|Keyes
US|USYEM|Emory
US|USYEP|East Palestine
US|USYER|Sisters
US|USYFA|Florida City
US|USYFQ|Lafayette
US|USYFX|Fox Lake
US|USYFZ|Frazeysburg
US|USYGL|Glennville
US|USYGS|Groves
US|USYHB|Heyburn
US|USYHE|Cowiche
US|USYHM|Holmes
US|USYHR|Hebron, US
US|USYIG|Ingleside, US YIG
US|USYIL|Indialantic
US|USYKB|York Beach
US|USYKL|Hoyt Lakes
US|USYL2|Peach Bottom
US|USYL9|Sylvania, US
US|USYLB|Lebec
US|USYLD|Lind
US|USYLO|Logan Township
US|USYLP|Lake Providence
US|USYLR|Littlerock
US|USYLT|Lanett
US|USYLU|Lula
US|USYLY|West Sayville
US|USYMD|Madison Park
US|USYMK|Murdock
US|USYMR|Mosier
US|USYMV|Mount Vernon
US|USYNA|Naches
US|USYNJ|Columbia
US|USYNN|Glenndale
US|USYNO|North Woodstock
US|USYOB|Oakboro
US|USYOC|Lincoln City
US|USYOK|Yoke Bay
US|USYOQ|Ogunquit
US|USYP5|Purchase
US|USYPB|Peterborough
US|USYPF|Pigeon Forge
US|USYPH|Philomath
US|USYPN|Pine Bush
US|USYPR|Port Republic
US|USYRD|Runnemede
US|USYRE|Morehouse
US|USYRF|Ruffin
US|USYRG|Ragland
US|USYRO|Raytown
US|USYRP|Rapidan
US|USYRX|Star
US|USYRY|Reynoldsville
US|USYSB|Sebree
US|USYSC|Chelsea, US
US|USYSD|Shedd
US|USYSG|Sandy Springs
US|USYSH|Shamokin
US|USYSJ|Saint Joseph
US|USYSK|Smokey Point
US|USYSP|Sproul
US|USYSS|Soda Springs
US|USYST|Winchester
US|USYSV|Smelterville
US|USYSY|South Glastonbury
US|USYTA|Tallassee, Elmore
US|USYTC|Tri-Cities
US|USYTH|Bothell
US|USYTJ|Bartow
US|USYTL|Talent
US|USYTO|Tomhicken
US|USYTW|Youngstown
US|USYU5|Cayucos
US|USYUD|Naples
US|USYUG|Union Gap
US|USYUP|Upper Brookville
US|USYVI|Vashon Island
US|USYVO|Lynnhaven Roads
US|USYVR|Varnell
US|USYWA|Willacoochee
US|USYWD|Ward
US|USYWE|West Homestead
US|USYWH|Whately
US|USYWI|Wilcox
US|USYWR|Woolrich
US|USYWW|Cokeville
US|USYWZ|Wayzata
US|USYXB|Cypress Bend
US|USYYG|Grayson
US|USYYX|Bel Ridge
US|USZ4X|Sheldon, US
US|USZAD|Alvarado, US
US|USZAL|Waverly Hall
US|USZAN|Mabton
US|USZAO|Taintor
US|USZAY|Marcy
US|USZBA|Bunker Hill
US|USZBI|Bolton Landing
US|USZBK|Rhinebeck
US|USZBP|Bastrop
US|USZCB|Cibolo
US|USZCC|Clara City
US|USZCE|Creedmoor
US|USZCG|Childersburg
US|USZCS|Clawson
US|USZCT|Centralia
US|USZCV|Coal Valley
US|USZCW|Cromwell
US|USZCY|Clancy
US|USZCZ|Cazenovia
US|USZDC|Clarendon Heights
US|USZDE|Dolores
US|USZDG|West Reading
US|USZDQ|Duquesne
US|USZDS|Sands Point
US|USZDZ|Dutzow
US|USZEC|Commerce
US|USZEF|East Falmouth
US|USZEH|Helen
US|USZEM|Elkmont
US|USZEN|Ellettsville
US|USZEO|Excelsior Springs
US|USZEP|East Walpole
US|USZET|Ellington
US|USZEV|Ellaville
US|USZEW|Ellenwood
US|USZFI|Fisher Island, Miami
US|USZFM|Fruitland, US ZFM
US|USZGE|Glidden
US|USZGG|Beggs
US|USZGN|North Grosvenor Dale
US|USZGP|Grosse Ile
US|USZGQ|Galeton
US|USZGT|Charleston Heights
US|USZGU|Ferguson
US|USZGZ|Geneseo
US|USZHB|Sabetha
US|USZHE|Okarche
US|USZHM|Hilmar
US|USZHT|Hoisington
US|USZHU|Hasbrouck Heights
US|USZHW|Harwood, US
US|USZIC|Rickreall
US|USZIK|Inkom
US|USZIW|Winter Springs
US|USZIX|Middle Island
US|USZJ9|Jeffersonville
US|USZKL|Tarpon Springs
US|USZKN|Dickson
US|USZLG|Lake Garfield
US|USZLO|Glen Flora
US|USZLP|Circle Pines
US|USZLT|League City
US|USZLW|Longmeadow
US|USZMG|Miami Gardens
US|USZMP|Newburyport
US|USZMQ|Manasquan
US|USZMU|Murphy
US|USZMW|Muldrow
US|USZMY|Manheim Center
US|USZNH|Tenants Harbour
US|USZNR|North Royalton
US|USZNT|Tryon
US|USZOD|Oviedo
US|USZOH|Mohnton
US|USZOI|Charleroi, US
US|USZOP|Satsop
US|USZOR|Sarasota
US|USZOT|Olivette
US|USZOW|Ooltewah
US|USZPB|Pembroke Park
US|USZPP|Hollsopple
US|USZPT|Portageville
US|USZPU|Maple Bluff
US|USZPW|Powhatan
US|USZQC|Clinchfield
US|USZQE|Quarryville
US|USZQU|Queen City
US|USZQZ|Coalfield
US|USZR9|Zirconia
US|USZRB|Riverbank
US|USZRC|Cramerton
US|USZRE|Rowlett
US|USZRH|Center Hill
US|USZRR|Carrboro
US|USZRY|Rye, US
US|USZS2|Swoope
US|USZSB|Stevensburg
US|USZSD|Sutherland
US|USZSG|Spring Grove, US ZSG
US|USZSI|San Acacio
US|USZSO|Sherborn
US|USZSP|Stephen
US|USZST|Stormville
US|USZSU|Sugarcreek
US|USZTB|East Bloomfield
US|USZTG|Tangent
US|USZTK|Winnetka
US|USZTP|White Pine
US|USZTR|Tillar
US|USZTU|Toughkenamon
US|USZUC|Union Center
US|USZUM|Zumbrota
US|USZVA|Silva
US|USZVB|Brownsville, US ZVB
US|USZVY|Eden Valley, US
US|USZWB|Breezewood
US|USZWC|New Columbia
US|USZWK|Wyckoff
US|USZWM|McEwen
US|USZWZ|Premont
US|USZXE|Mer Rouge
US|USZXQ|Westover
US|USZXZ|San Lucas
US|USZYF|Forsyth
US|USZYH|York Harbor
US|USZYI|Tybee Island
US|USZYK|Keysville
US|USZYL|Edson
US|USZYN|Cheyenne Wells
US|USZYT|Ladysmith, US
US|USZYX|South Hamilton
US|USZYY|Suttons Bay
US|USZZB|Bogart
US|USZZC|Corolla
US|USZZH|Northport
US|USZZX|Emerald Isle
UY|UYCAR|Carmelo
UY|UYCPP|Cuenca del Plata
UY|UYCYR|Colonia
UY|UYDZO|Durazno
UY|UYFZB|Fray Bentos
UY|UYJIT|Jose Ignacio Terminal
UY|UYJLC|Juan L. Lacaze
UY|UYLAP|La Paloma/Rocha
UY|UYMER|Mercedes
UY|UYMVD|Montevideo
UY|UYNVP|Nueva Palmira
UY|UYPDP|Punta del Este
UY|UYPDU|Paysandu
UY|UYPIR|Piriapolis
UY|UYSTY|Salto, UY
UZ|UZAKT|Akaltyn
UZ|UZASA|Asaka
VC|VCBQU|Port Elizabeth, Bequia
VC|VCCAN|Canouan Island
VC|VCCRP|Campden Park
VC|VCGRG|Georgetown, VC
VC|VCKTN|Kingstown
VC|VCMQS|Mustique Island
VC|VCSVD|Saint Vincent
VC|VCUNI|Union Island
VE|VEAMY|Amuay
VE|VEARA|Araya
VE|VEBAV|Bachaquero/Maracaibo L
VE|VEBJV|Bajo Grande/Maracaibo L
VE|VECAR|Caripito
VE|VECBL|Ciudad Bolivar
VE|VECBS|Cabimas/Maracaibo L
VE|VECGU|Ciudad Guayana
VE|VECHQ|Chiquinquira
VE|VECHV|Chichiriviche
VE|VECMR|Puerto Cumarebo
VE|VECUM|Cumana
VE|VECUP|Carupano
VE|VECXA|Caicara de Orinoco
VE|VECZE|Coro
VE|VEEGU|El Guamache
VE|VEELC|El Chaure
VE|VEELP|El Palito
VE|VEETV|El Tablazo/Maracaibo L
VE|VEGUA|Guaranao
VE|VEGUB|Guaranao Bay
VE|VEGUI|Guiria
VE|VEGUT|Guanta
VE|VEJOT|Jose Terminal
VE|VELAG|La Guaira
VE|VELCV|La Ceiba/Maracaibo L
VE|VELEC|La Estacada
VE|VELGY|Lagunillas
VE|VELSP|Las Piedras
VE|VELSV|La Salina/Maracaibo L
VE|VELVL|La Vela de Coro
VE|VEMAR|Maracaibo
VE|VEMIV|Puerto Miranda/Maracaibo L.
VE|VEMOR|Moron
VE|VEMTV|Matanzas, VE
VE|VEPAR|Paradero
VE|VEPBL|Puerto Cabello
VE|VEPCA|Punta Camacho
VE|VEPCN|Punta Cardon
VE|VEPCO|Puerto Carenero
VE|VEPCT|Paracotos
VE|VEPCU|Punta Cuchillo
VE|VEPCZ|Puerto La Cruz
VE|VEPFI|Punto Fijo
VE|VEPHO|Puerto de Hierro
VE|VEPLA|Palua
VE|VEPLV|Punta de Palmas
VE|VEPMP|Pampatar
VE|VEPMR|Palmarejo/Maracaibo L.
VE|VEPPD|Punta de Piedra
VE|VEPPZ|Puerto Paez
VE|VEPRC|Paraguana Refinery Center
VE|VEPRG|Pertigalete
VE|VEPSU|Puerto Sucre
VE|VEPTZ|Petrozuata
VE|VEPYH|Puerto Ayacucho
VE|VEPZO|Puerto Ordaz
VE|VESFD|San Fernando de Apure
VE|VESFX|San Felix
VE|VESLV|San Lorenzo/Maracaibo L
VE|VETJV|Tia Juana/Maracaibo L
VE|VETUR|Turiamo
VE|VEYUR|Urena
VG|VGEIS|Beef Island, Tortola
VG|VGJVD|Jost Van Dyke
VG|VGNIS|Norman Island
VG|VGPUR|Port Purcell
VG|VGRAD|Road Town, Tortola
VG|VGSHO|Sopers Hole
VG|VGTOV|Tortola
VI|VICHA|Charlotte Amalie, Saint Thomas
VI|VICTD|Christiansted, Saint Croix
VI|VICZB|Cruz Bay, Saint John
VI|VIENP|Enighed Pond
VI|VIFRD|Frederiksted, Saint Croix
VI|VIHOC|Hovic
VI|VILIB|Limetree Bay
VI|VIPAX|Port Alucroix
VI|VISTT|Saint Thomas, VI
VN|VNBAN|Cam Lam
VN|VNBAO|Bao Loc
VN|VNBCD|Ben Dam Con Dao Terminals
VN|VNBDG|Binh Duong Terminal
VN|VNBDU|Binh Duong
VN|VNBEN|Benthuy
VN|VNBHO|Bach Ho
VN|VNBLG|Binh Long Port
VN|VNBMH|Binh Minh
VN|VNBNG|Ben Nghe
VN|VNBNO|Ba Ngoi
VN|VNBSE|Bong Sen
VN|VNC8Q|Chu Lai
VN|VNCCA|Cua Cam Terminal
VN|VNCCU|Cai Cui Port
VN|VNCLI|Cat Lai
VN|VNCLO|Culao
VN|VNCMT|Cai Mep International Terminal
VN|VNCMY|Chan May Port
VN|VNCPH|Cam Pha
VN|VNCRB|Camranh
VN|VNCSG|Sai Gon Port
VN|VNCUA|Cua Lo
VN|VNCUV|Cua Viet Port
VN|VNCVE|Chua Ve Terminal
VN|VNDAD|Da Nang
VN|VNDMO|Dam Mon
VN|VNDN3|Dong Hai
VN|VNDNA|Dong Nai
VN|VNDOH|Dong Hoi
VN|VNDQT|Dung Quat
VN|VNDTH|Dong Thap
VN|VNDTS|Tien Sa Terminal
VN|VNDVU|Dinh Vu Terminal
VN|VNDXA|Doan Xa Terminal
VN|VNDXN|Dong Xuyen Port
VN|VNGDA|Go Dau A Terminal
VN|VNGDB|Go Dau B Terminal
VN|VNHAA|Hoai An
VN|VNHAN|Hanoi
VN|VNHAT|Ha Tinh
VN|VNHCH|Hon Chong
VN|VNHDG|Hai Duong
VN|VNHIA|Hoi An
VN|VNHLG|Ha Long
VN|VNHLP|Hon La Port
VN|VNHNH|Bong Son
VN|VNHON|Hongai
VN|VNHPH|Haiphong
VN|VNHPP|Tan Cang Hiep Phuoc Port
VN|VNHSN|Hai Son
VN|VNHUI|Hue
VN|VNHYN|Hung Yen
VN|VNIPH|Phuoc Long ICD
VN|VNITX|ICD TRANSIMEX THU DUC
VN|VNKHU|Khonh Hung
VN|VNKYH|Ky Ha Terminal
VN|VNKYQ|Ky Ha Quang Nam Terminal
VN|VNLAP|Long An International Port
VN|VNLBN|Long Binh
VN|VNLBT|Long Binh Tan
VN|VNLMP|Vietnam Lee & Man Port
VN|VNLPO|Lotus Port
VN|VNLTH|Long Thanh
VN|VNMOC|Mong Cai
VN|VNMTH|My Thoi
VN|VNMUT|My Tho
VN|VNNCN|Nam Can Port
VN|VNNGH|Nghi Son
VN|VNNGT|Nghe Tinh
VN|VNNHA|Nha Trang
VN|VNNHD|Nam Hai Dinh Vu Port
VN|VNNHT|Nhon Trach
VN|VNNIH|Ninh Hoa
VN|VNNMD|Nam Dinh
VN|VNNVT|Nguyen Van Troi Port
VN|VNOCL|Cat Lai Oil Port
VN|VNONB|Nha Be Oil Port
VN|VNOSP|Saigon Petro Oil Terminal
VN|VNOTW|B12 Oil Terminal
VN|VNPAP|Phuoc An
VN|VNPHA|Phan Rang
VN|VNPHB|Phu Bai
VN|VNPHG|Phuoc Long
VN|VNPHH|Phan Thiet
VN|VNPHL|Phuoe Le
VN|VNPHU|Phu My
VN|VNPQC|Phu Quoc
VN|VNQBH|Quang Binh
VN|VNQNH|Quang Ninh
VN|VNQNT|Tan Cang Qui Nhon
VN|VNQUL|Quang Long
VN|VNQUT|Quang Tri
VN|VNRDG|Rang Dong
VN|VNRQU|Rao Qua
VN|VNSAD|Sa Dec
VN|VNSDP|Son Duong Port
VN|VNSGN|Ho Chi Minh City
VN|VNSH9|Song Han 9
VN|VNSIT|Saigon ITV/Phu My
VN|VNSON|Song Doc
VN|VNSPC|Hiep Phuoc Port
VN|VNSTD|Su Tu Den
VN|VNSTR|ICD Sotrans
VN|VNTAM|Tanamexco ICD
VN|VNTBB|Tuy Hoa
VN|VNTBI|Thang Binh
VN|VNTCG|Tan Cang
VN|VNTCN|Tan Canh
VN|VNTHD|Thu Dau Mot
VN|VNTHO|Thanh Hoa
VN|VNTHU|Thuan An
VN|VNTMT|Tan Cang - Mien Trung Terminal
VN|VNTNA|Thi Nai Port
VN|VNTNO|Tra Noc
VN|VNTOT|Cai Mep
VN|VNTPP|Thanh Phuoc Port
VN|VNTRE|Ben Tre
VN|VNTTD|Tan Thuan Dong
VN|VNTVN|Transvina Terminal
VN|VNUIH|Quy Nhon
VN|VNVAG|Vung Ang
VN|VNVCA|Can Tho
VN|VNVCH|Vat Cach
VN|VNVHG|Vinalines Hau Giang Port
VN|VNVIC|Ho Chi Minh, VICT
VN|VNVLG|Vinh Long
VN|VNVLO|Vinh Loi
VN|VNVNH|Vinh
VN|VNVPH|Van Phong
VN|VNVRO|Vung Ro
VN|VNVUT|Vung Tau
VN|VNXNG|Quang Ngai
VU|VULUG|Luganville
VU|VUPSA|Port Sandwich
VU|VUSAN|Santo
VU|VUVLI|Port Vila
WF|WFHLO|Halalo
WF|WFMAU|Mata'utu
WF|WFSIG|Sigave
WS|WSAAU|Asau
WS|WSAPW|Apia
XZ|XZAAD|Aasgard
XZ|XZANT|Ardjuna
XZ|XZANU|Anoa Natuna
XZ|XZBUV|Buffalo Venture, XZ
XZ|XZCMT|Camar Marine Terminal
XZ|XZDHS|Dai Hung (STS Load)
XZ|XZDHT|Dai Hung (Tandem Load)
XZ|XZDRA|Draugen
XZ|XZDTL|Dulang Marine Terminal
XZ|XZHEI|Heidrun
XZ|XZKMT|Kakap Marine Terminal
XZ|XZLAM|Laminaria Terminal
XZ|XZLGT|Legendre Terminal, XZ
XZ|XZNJO|Njord
XZ|XZNNE|Norne
XZ|XZNTE|Northern Endeavour, XZ
XZ|XZOCA|Co-operation Zone A (AU,ID)
XZ|XZSBY|Sibuko Bay
XZ|XZSHA|Al Shaheen terminal
XZ|XZSTP|Stage Platform
XZ|XZSUU|Suursaq
XZ|XZTGR|Tandjung Gerem
XZ|XZWRT|Widuri Marine Terminal
XZ|XZYET|Yetagun Field
YE|YEADE|Aden
YE|YEAHW|Ahwar
YE|YEELK|El Katieb
YE|YEHAR|Harad
YE|YEHAU|Haura
YE|YEHOD|Hodeidah
YE|YEKHO|Khokha
YE|YELAD|Little Aden
YE|YEMKX|Mukalla
YE|YEMOK|Mokha
YE|YEMYN|Mareb
YE|YEPRM|Perim Island
YE|YERAI|Ras Isa Terminal
YE|YERAK|Ras Al Kalib
YE|YESAL|Saleef Port
YE|YESCT|Suqutra
YE|YESYE|Sadah
YT|YTDZA|Dzaoudzi-Pamandzi Apt
YT|YTKNK|Kani-Keli
YT|YTLON|Longoni
YT|YTMAM|Mamoudzou
ZA|ZA2WC|Klipheuwel
ZA|ZA3WC|Goudiniweg
ZA|ZA7WC|Riviersonderend
ZA|ZA8GT|Bottelary
ZA|ZAAOB|Algoa Bay
ZA|ZABGR|Kingsford, ZA
ZA|ZABWA|Botswana
ZA|ZACPT|Cape Town
ZA|ZACTP|Eastern Cape
ZA|ZADRU|De Rust
ZA|ZADUR|Durban
ZA|ZADWK|De Waterkant
ZA|ZAEBY|Elands Bay
ZA|ZAEDG|Mount Edgecombe
ZA|ZAELS|East London
ZA|ZAFHK|Fish Hoek
ZA|ZAGRH|Grahamstown
ZA|ZAGSF|Garsfontein
ZA|ZAGTY|Gately
ZA|ZAIVI|Island View
ZA|ZAJOH|Port Saint John's
ZA|ZAJTP|Jet Park
ZA|ZAKKN|Komkans
ZA|ZAKOM|Kommetjie
ZA|ZAKOO|Langkloof
ZA|ZAKOS|Kenton-on-Sea
ZA|ZAKUU|Kasulu
ZA|ZAKYA|Kyalami
ZA|ZALER|Lerato
ZA|ZAMD3|Madantsane
ZA|ZAMDE|Meadowdale
ZA|ZAMWT|Maydon Whart
ZA|ZAMZY|Mossel Bay
ZA|ZANGG|New Germany
ZA|ZANNL|Nottingham Road
ZA|ZANOL|Port Nolloth
ZA|ZANUF|Nuffield Springs
ZA|ZAPED|Port Edward, ZA
ZA|ZAPEN|Pennington
ZA|ZAPHX|Phoenix
ZA|ZAPIT|Point
ZA|ZAPLZ|Gqeberha
ZA|ZAPNL|Paardeneiland
ZA|ZARCB|Richards Bay
ZA|ZARSS|Izmit, ZA
ZA|ZARWC|Riebeek West
ZA|ZASDB|Saldanha Bay
ZA|ZASHM|Robertsham
ZA|ZASID|Sidwell
ZA|ZASMN|Simon's Town
ZA|ZASNL|Southbroom
ZA|ZASTD|Strand, ZA
ZA|ZASTR|Struandale
ZA|ZATHR|Arcadia
ZA|ZAVAC|Vaalcon
ZA|ZAWAT|Waterfront
ZA|ZAWTN|Winterton
ZA|ZAWWC|Wemmershoek
ZA|ZAZBA|Coega
ZA|ZAZE4|Sezela
ZM|ZMSIA|Siavonga
ZW|ZWCHE|Chegutu
ZW|ZWFLU|Filabusi
ZW|ZWGWA|Gwanda
ZW|ZWRSP|Rusape
ZW|ZWZMZ|Zimbabwe`;

export const IATA_AIRPORTS = `US|WKK|Aleknagik / New Airport
AG|BBQ|Codrington (Burton-Nibbs International Airport)
SB|HIR|Honiara International Airport
SB|MUA|Munda Airport
NR|INU|Yaren (Nauru International Airport)
AU|WSI|Western Sydney International (Nancy-Bird Walton) Airport
CN|AXF|Alxa Left Banner Bayanhot Airport
PG|VMU|Baimuru Airport
PG|BUA|Buka Island (Buka Airport)
PG|OPU|Balimo Airport
PG|CMU|Kundiawa (Chimbu Airport)
PG|DAU|Daru Airport
PG|GKA|Goronka (Goroka Airport)
PG|GUR|Gurney Airport
PG|PNP|Popondetta (Girua Airport)
PG|HKN|Kimbe (Hoskins Airport)
PG|KMA|Kerema Airport
PG|KVG|Kavieng Airport
PG|MAG|Madang Airport
PG|HGU|Mount Hagen Kagamuga Airport
PG|MDU|Mendi Airport
PG|MAS|Manus Island (Momote Airport)
PG|LAE|Lae (Nadzab Tomodachi International Airport)
PG|POM|Port Moresby Jacksons International Airport
PG|RAB|Kokopo (Tokua Airport)
PG|VAI|Vanimo Airport
PG|WBM|Wapenamanda Airport
PG|WWK|Wewak International Airport
GL|JEG|Aasiaat Airport
GL|CNP|Neerlerit Inaat Airport
GL|GOH|Nuuk International Airport
GL|JAV|Ilulissat Airport
GL|KUS|Kulusuk Airport
GL|NAQ|Qaanaaq Airport
GL|SFJ|Kangerlussuaq International Airport
GL|JHS|Sisimiut Airport
IS|AEY|Akureyri International Airport
IS|EGS|Egilsstair Airport
IS|GRY|Grimsey/Sandvik (Grimsey Airport)
IS|HFN|Hofn (Hornafjorur Airport)
IS|IFJ|Isafjorur Airport
IS|KEF|Reykjavik (Keflavik International Airport)
IS|RKV|Reykjavik Domestic Airport
IS|VPN|Vopnafjorur Airport
XK|PRN|Prishtina (Pristina Adem Jashari International Airport)
BR|VDC|Vitoria da Conquista (Glauber de Andrade Rocha Airport)
BZ|CUK|Caye Caulker Airport
BZ|CYC|Caye Chapel Airport
BZ|CZH|Corozal Airport
BZ|DGA|Dangriga Airport
BZ|SPR|San Pedro (John Greif II Airport)
BZ|TZA|Belize City (Sir Barry Bowen Municipal Airport)
CA|YAA|Anahim Lake Airport
CA|XQU|Qualicum Beach Airport
CA|ZEL|Bella Bella (Campbell Island) Airport
CN|BZX|Bazhong Enyang Airport
CN|HSC|Shaoguan Danxia Airport
CN|JGS|Ji'an (Jinggangshan Airport)
CN|JNH|Xiuzhou, Hangzhou (Jiaxing Nanhu Airport)
CN|DDR|Xigaze (Dingri) (Shigatse Tingri Airport)
CN|HQL|Tashikuergan Hongqilafu Airport
CN|LSG|Leshan (Wutongqiao) (Leshan Airport)
CN|HET|Hohhot Shengle International Airport
CN|ZAT|Zhaotong Zhaoyang Airport
CN|BFY|Bengbu Tenghu Airport
CA|YAG|Fort Frances Municipal Airport
CA|YAM|Sault Ste Marie Airport
CA|XKS|Kasabonika Airport
CA|YAY|St. Anthony Airport
CA|YAZ|Tofino / Long Beach Airport
CA|YBC|Baie-Comeau Airport
CA|QBC|Bella Coola Airport
CA|YBY|Bonnyville Airport
CA|YBG|Saguenay-Bagotville Airport
CA|YBK|Baker Lake Airport
CA|YBL|Campbell River Airport
CA|YBR|Brandon Municipal Airport
CA|YBX|Lourdes-de-Blanc-Sablon Airport
CA|YCB|Cambridge Bay Airport
CA|YCD|Nanaimo Airport
CA|YCG|Castlegar/West Kootenay Regional Airport
CA|YDA|Dawson City Airport
CA|YDF|Deer Lake Airport
CA|YDN|Dauphin Barker Airport
CA|YEG|Edmonton International Airport
CA|YEV|Inuvik Mike Zubko Airport
CA|YFB|Iqaluit Airport
CA|YFC|Fredericton International Airport
CA|YFS|Fort Simpson Airport
CA|YGL|La Grande Riviere Airport
CA|YGP|Michel-Pouliot Gaspe Airport
CA|YGR|Les Iles-de-la-Madeleine (Iles-de-la-Madeleine Airport)
CA|YGV|Havre-Saint-Pierre Airport
CA|YGW|Kuujjuarapik Airport
CA|YHM|John C. Munro Hamilton International Airport
CA|YHU|Montreal / Saint-Hubert Metropolitan Airport
CA|YHY|Hay River / Merlyn Carter Airport
CA|YHZ|Halifax / Stanfield International Airport
CA|YIF|St-Augustin (St Augustin Airport)
CA|YIV|Island Lake Airport
CA|YKA|Kamloops John Moose Fulton Field Regional Airport
CA|YKF|Breslau (Region of Waterloo International Airport)
CA|YKL|Schefferville Airport
CA|YLL|Lloydminster Airport
CA|YLK|Barrie-Lake Simcoe Regional Airport
CA|YLW|Kelowna International Airport
CA|YMM|Fort McMurray International Airport
CA|YMO|Moosonee Airport
CA|YMT|Chibougamau (Chapais Airport)
CA|YMX|Montreal Mirabel International Airport
CA|YNA|Natashquan Airport
CA|YND|Ottawa / Gatineau Airport
CA|YNL|Points North Landing Airport
CA|YOJ|High Level Airport
CA|YOW|Ottawa Macdonald-Cartier International Airport
CA|YPA|Prince Albert Glass Field
CA|YPE|Peace River Airport
CA|YPL|Pickle Lake Airport
CA|YPN|Port-Menier Airport
CA|YPQ|Peterborough Regional Airport
CA|YPR|Prince Rupert Airport
CA|YPW|Powell River Airport
CA|YPX|Puvirnituq Airport
CA|YPY|Fort Chipewyan Airport
CA|YPZ|Burns Lake Airport
CA|YQA|Gravenhurst (Muskoka Airport)
CA|YQB|Quebec Jean Lesage International Airport
CA|YQD|The Pas Airport
CA|YQG|Windsor International Airport
CA|YQH|Watson Lake Airport
CA|YQK|Kenora Airport
CA|YQL|Lethbridge County Airport
CA|YQM|Greater Moncton Romeo LeBlanc International Airport
CA|YQN|Nakina Airport
CA|YQQ|Comox Valley International Airport / CFB Comox
CA|YQR|Regina International Airport
CA|YQT|Thunder Bay International Airport
CA|YQU|Grande Prairie Airport
CA|YQX|Gander International Airport
CA|YQY|Sydney / J.A. Douglas McCurdy Airport
CA|YQZ|Quesnel Airport
CA|YRB|Resolute Bay Airport
CA|YRJ|Roberval Airport
CA|YRL|Red Lake Airport
CA|YRT|Rankin Inlet Airport
CA|YSB|Sudbury Airport
CA|YSF|Stony Rapids Airport
CA|YSJ|Saint John Airport
CA|YSM|Fort Smith Airport
CA|YCM|Niagara-on-the-Lake (Niagara District Airport)
CA|YTH|Thompson Airport
CA|YTS|Timmins/Victor M. Power
CA|YTZ|Billy Bishop Toronto City Airport
CA|YUL|Montreal / Pierre Elliott Trudeau International Airport
CA|YUX|Sanirajak (Hall Beach Airport)
CA|YUY|Rouyn-Noranda (Rouyn Noranda Airport)
CA|YVB|Bonaventure Airport
CA|YVC|La Ronge Airport
CA|YVO|Val-d'Or Airport
CA|YVP|Kuujjuaq Airport
CA|YVQ|Norman Wells Airport
CA|YVR|Vancouver International Airport
CA|YVV|Wiarton Airport
CA|YWG|Winnipeg / James Armstrong Richardson International Airport
CA|YWK|Wabush Airport
CA|YWL|Williams Lake Airport
CA|YXC|Cranbrook/Canadian Rockies International Airport
CA|YXE|Saskatoon John G. Diefenbaker International Airport
CA|YXH|Medicine Hat Regional Airport
CA|YXJ|Fort Saint John (Fort St John / North Peace Regional Airport)
CA|YXL|Sioux Lookout Airport
CA|YXS|Prince George (International) Airport
CA|YXT|Northwest Regional Airport Terrace-Kitimat
CA|YXU|London International Airport
CA|YXX|Abbotsford International Airport
CA|YXY|Whitehorse / Erik Nielsen International Airport
CA|YYB|North Bay Jack Garland Airport
CA|YYC|Calgary International Airport
CA|YYD|Smithers Airport
CA|YYE|Fort Nelson Airport
CA|YYF|Penticton Regional Airport
CA|YYG|Charlottetown Airport
CA|YYJ|Victoria International Airport
CA|YYL|Lynn Lake Airport
CA|YYQ|Churchill Airport
CA|YYR|Goose Bay Airport
CA|YYT|St. John's International Airport
CA|YYY|Mont-Joli (Mont Joli Airport)
CA|YYZ|Toronto Pearson International Airport
CA|YZF|Yellowknife International Airport
CA|YZP|Sandspit Airport
CA|YZS|Coral Harbour Airport
CA|YZT|Port Hardy Airport
CA|YZU|Whitecourt Airport
CA|YZV|Sept-Iles Airport
CA|ZBF|South Tetagouche (Bathurst Airport)
CA|ZMT|Masset Airport
CA|ZSJ|Sandy Lake Airport
DZ|BJA|Bejaia (Soummam-Abane Ramdane Airport)
DZ|ALG|Algiers (Houari Boumediene Airport)
DZ|DJG|Tiska Djanet Airport
DZ|VVZ|Illizi Takhamalt Airport
DZ|QSF|Setif (Ain Arnat Airport)
DZ|TMR|Tamanrasset (Aguenar - Hadj Bey Akhamok Airport)
DZ|GJL|Tahir (Jijel Ferhat Abbas Airport)
DZ|MZW|Mecheria Airport
DZ|AAE|Annaba Rabah Bitat Airport
DZ|CZL|Constantine (Mohamed Boudiaf International Airport)
DZ|TEE|Cheikh Larbi Tebessi Airport
DZ|BLJ|Batna Mostefa Ben Boulaid Airport
DZ|TIN|Tindouf Airport
DZ|CFK|Chlef Aboubakr Belkaid International Airport
DZ|TLM|Zenata - Messali El Hadj Airport
DZ|ORN|Oran Es-Senia (Ahmed Ben Bella) International Airport
DZ|CBH|Bechar Boudghene Ben Ali Lotfi Airport
DZ|BMW|Bordj Badji Mokhtar Airport
DZ|AZR|Adrar (Touat-Cheikh Sidi Mohamed Belkebir Airport)
DZ|BSK|Biskra - Mohamed Khider Airport
DZ|ELG|El Menia (El Golea Airport)
DZ|GHA|El Atteuf (Noumerat - Moufdi Zakaria Airport)
DZ|HME|Hassi Messaoud-Oued Irara Krim Belkacem Airport
DZ|INZ|In Salah Airport
DZ|TGR|Touggourt Sidi Madhi Airport
DZ|LOO|Laghouat - Molay Ahmed Medeghri Airport
DZ|ELU|Guemar Airport -
DZ|TMX|Timimoun Airport
DZ|OGX|Ouargla (Ain Beida Airport)
DZ|IAM|Zarzaitine - In Amenas Airport
BJ|COO|Cotonou Cadjehoun International Airport
BF|OUA|Ouagadougou Thomas Sankara International Airport
BF|BOY|Bobo Dioulasso Airport
GH|ACC|Accra (Kotoka International Airport)
GH|TML|Tamale (Yakubu Tali International Airport)
GH|KMS|Kumasi (Prempeh I International Airport)
GH|NYI|Sunyani Airport
GH|TKD|Sekondi-Takoradi (Takoradi Airport)
CI|ABJ|Abidjan (Felix-Houphouet-Boigny International Airport)
CI|BYK|Bouake Airport
CI|HGO|Korhogo Airport
CI|SPY|San Pedro Airport
NG|DKA|Katsina (Umaru Musa Yar'adua Airport)
NG|ABV|Abuja (Nnamdi Azikiwe International Airport)
NG|QUO|Uyo (Akwa Ibom International Airport)
NG|AKR|Akure Airport
NG|ABB|Asaba International Airport
NG|BCU|Sir Abubakar Tafawa Balewa Bauchi State International Airport
NG|BNI|Benin Airport
NG|CBQ|Calabar (Margaret Ekpo International Airport)
NG|ENU|Enegu (Akanu Ibiam International Airport)
NG|GMO|Gombe Lawanti International Airport
NG|IBA|Ibadan Airport
NG|ILR|Ilorin/Ogbomosho (General Tunde Idiagbon International Airport)
NG|QOW|Owerri (Sam Mbakwe International Cargo Airport)
NG|JOS|Jos (Yakubu Gowon Airport)
NG|KAD|Kaduna International Airport
NG|KAN|Mallam Aminu Kano International Airport
NG|MIU|Maiduguri International Airport
NG|MDI|Makurdi Airport
NG|LOS|Lagos (Murtala Muhammed International Airport)
NG|PHC|Port Harcourt International Airport
NG|SKO|Sokoto (Sadiq Abubakar III International Airport)
NG|QRW|Okpe (Warri Airport)
NG|YOL|Yola Airport
NE|NIM|Niamey (Diori Hamani International Airport)
NE|ZND|Zinder Airport
TN|TBJ|Tabarka-Ain Draham International Airport
TN|MIR|Monastir Habib Bourguiba International Airport
TN|NBE|Enfidha - Hammamet International Airport
TN|TUN|Tunis Carthage International Airport
TN|DJE|Mellita (Djerba Zarzis International Airport)
TN|SFA|Sfax Thyna International Airport
TN|TOE|Tozeur Nefta International Airport
TG|LFW|Lome-Tokoin International Airport
BE|ANR|Antwerp International Airport (Deurne)
BE|BRU|Zaventem (Brussels Airport)
BE|CRL|Brussels South Charleroi Airport
BE|LGG|Grace-Hollogne (Liege Airport)
BE|OST|Oostende (Ostend-Bruges International Airport)
DE|HDF|Zirchow (Heringsdorf Airport)
DE|BER|Berlin Brandenburg Airport
DE|DRS|Dresden Airport
DE|ERF|Erfurt-Weimar Airport
DE|FRA|Frankfurt am Main (Frankfurt Main Airport)
DE|FMO|Greven (Munster Osnabruck Airport)
DE|HAM|Hamburg Helmut Schmidt Airport
DE|CGN|Koln (Cologne) (Cologne Bonn Airport)
DE|DUS|Dusseldorf Airport
DE|MUC|Munich Airport
DE|NUE|Nuremberg Airport
DE|LEJ|Schkeuditz (Leipzig/Halle Airport)
DE|SCN|Saarbrucken Airport
DE|STR|Stuttgart Airport
DE|HAJ|Hannover Airport
DE|BRE|Bremen Airport
DE|HHN|Frankfurt am Main (Lautzenhausen) (Frankfurt-Hahn Airport)
DE|MHG|Mannheim-City Airport
DE|LBC|Lubeck Blankensee Airport
DE|FMM|Memmingen Allgau Airport
DE|PAD|Buren (Paderborn Lippstadt Airport)
DE|NRN|Weeze (Niederrhein) Airport
DE|DTM|Dortmund Airport
DE|FDH|Bodensee Airport Friedrichshafen
DE|FKB|Rheinmunster (Karlsruhe Baden-Baden Airport)
DE|KSF|Calden (Kassel Airport)
DE|GWT|Westerland Sylt Airport
EE|KDL|Kardla Airport
EE|URE|Kuressaare Airport
EE|EPU|Parnu Airport
EE|TLL|Lennart Meri Tallinn Airport
EE|TAY|Tartu Airport
FI|ENF|Enontekio Airport
FI|HEL|Helsinki (Vantaa) (Helsinki Vantaa Airport)
FI|IVL|Ivalo Airport
FI|JOE|Joensuu Airport
FI|JYV|Jyvaskylan Maalaiskunta (Jyvaskyla Airport)
FI|KEM|Kemi / Tornio (Kemi-Tornio Airport)
FI|KAJ|Kajaani Airport
FI|KOK|Kokkola / Kruunupyy (Kokkola-Pietarsaari Airport)
FI|KAO|Kuusamo Airport
FI|KTT|Kittila International Airport
FI|KUO|Kuopio / Siilinjarvi (Kuopio Airport)
FI|LPP|Lappeenranta Airport
FI|MHQ|Mariehamn Airport
FI|OUL|Oulu / Oulunsalo (Oulu Airport)
FI|POR|Pori Airport
FI|RVN|Rovaniemi Airport
FI|SVL|Savonlinna Airport
FI|TMP|Tampere / Pirkkala (Tampere-Pirkkala Airport)
FI|TKU|Turku Airport
FI|VAA|Vaasa Airport
GB|BFS|Belfast International Airport
GB|BHD|George Best Belfast City Airport
GB|LDY|Derry, Derry and Strabane (City of Derry Airport)
GB|BHX|Birmingham, West Midlands (Birmingham Airport)
GB|MAN|Manchester, Greater Manchester (Manchester Airport)
GB|CAL|Campbeltown Airport
GB|EOI|Eday Airport
GB|CWL|Cardiff International Airport
GB|BRS|Bristol Airport
GB|LPL|Liverpool John Lennon Airport
GB|LTN|Luton, Luton (London Luton Airport)
GB|BOH|Bournemouth Airport
GB|SOU|Southampton Airport
GB|NQY|Newquay, Cornwall (Cornwall Airport Newquay)
GG|ACI|Saint Anne (Alderney Airport)
GG|GCI|Saint Peter Port (Guernsey Airport)
JE|JER|St. Peter (Jersey Airport)
GB|LGW|London Gatwick Airport
GB|LCY|London City Airport
GB|LHR|London Heathrow Airport
GB|SEN|Southend-on-Sea, Essex (London Southend Airport)
GB|HUY|Grimsby, Lincolnshire (Humberside Airport)
GB|LBA|Leeds, West Yorkshire (Leeds Bradford Airport)
IM|IOM|Castletown, Rushen (Isle of Man Airport)
GB|NCL|Newcastle upon Tyne, Tyne and Wear (Newcastle International Airport)
GB|MME|Darlington, Durham (Teesside International Airport)
GB|EMA|Nottingham, Leicestershire (East Midlands Airport)
GB|KOI|Kirkwall, Orkney Islands (Kirkwall Airport)
GB|LSI|Lerwick, Shetland (Sumburgh Airport)
GB|WIC|Wick John O'Groats Airport
GB|ABZ|Aberdeen International Airport
GB|INV|Inverness, Highland (Inverness Airport)
GB|GLA|Glasgow Airport
GB|EDI|Ingliston, Edinburgh (Edinburgh Airport)
GB|ILY|Isle of Islay, Argyll and Bute (Islay Airport)
GB|PIK|Prestwick, South Ayrshire (Glasgow Prestwick Airport)
GB|BEB|Balivanich, Eilean Siar (Benbecula Airport)
GB|DND|Dundee Airport
GB|SYY|Stornoway, Western Isles (Stornoway Airport)
GB|BRR|Eoligarry, Eilean Siar (Barra Airport)
GB|TRE|Balemartine, Argyll and Bute (Tiree Airport)
GB|NWI|Norwich, Norfolk (Norwich Airport)
GB|STN|London, Essex (London Stansted Airport)
GB|EXT|Exeter, Devon (Exeter International Airport)
FK|MPN|Mount Pleasant Airport / RAF Mount Pleasant
NL|AMS|Amsterdam Airport Schiphol
NL|MST|Maastricht Aachen Airport
NL|EIN|Eindhoven Airport
NL|GRQ|Groningen Airport Eelde
NL|RTM|Rotterdam The Hague Airport
IE|ORK|Cork International Airport
IE|CFN|Donegal Airport
IE|DUB|Dublin Airport
IE|NOC|Charlestown (Ireland West Airport Knock)
IE|KIR|Farranfore (Kerry Airport)
IE|SNN|Shannon Airport
DK|AAR|Aarhus Airport
DK|BLL|Billund Airport
DK|CPH|Copenhagen Kastrup Airport
DK|EBJ|Esbjerg Airport
DK|KRP|Midtjyllands Airport / Air Base Karup
DK|ODE|Odense Hans Christian Andersen Airport
DK|RKE|Copenhagen Roskilde Airport
DK|RNN|Rnne (Bornholm Airport)
DK|SGD|Snderborg Airport
FO|FAE|Vagar Airport
DK|AAL|Aalborg Airport
LU|LUX|Luxembourg-Findel International Airport
NO|AES|Alesund Airport
NO|ANX|Andya Airport, Andenes
NO|ALF|Alta Airport
NO|BNN|Brnnysund Airport, Brnny
NO|BOO|Bod Airport
NO|BGO|Bergen Airport, Flesland
NO|BJF|Batsfjord Airport
NO|BVG|Berlevag Airport
NO|KRS|Kristiansand(Kjevik) (Kristiansand Airport)
NO|BDU|Malselv (Bardufoss Airport)
NO|EVE|Evenes (Harstad/Narvik Airport)
NO|FRO|Flor Airport
NO|OSL|Oslo (Gardermoen) (Oslo Airport)
NO|HAU|Haugesund Airport, Karmy
NO|HFT|Hammerfest Airport
NO|HVG|Honningsvag Airport, Valan
NO|KSU|Kristiansund Airport, Kvernberget
NO|KKN|Kirkenes Airport, Hybuktmoen
NO|LKN|Leknes Airport
NO|MEH|Mehamn Airport
NO|MOL|Molde Airport, Ar
NO|MJF|Mosjen Airport, Kjrstad
NO|LKL|Lakselv Airport, Banak
NO|OLA|rland Airport
NO|HOV|rsta-Volda Airport, Hovden
NO|MQN|Mo i Rana Airport, Rssvoll
NO|RVK|Rrvik Airport, Ryum
NO|RRS|Rros Airport
NO|LYR|Longyearbyen (Svalbard Airport, Longyear)
NO|SVJ|Svolvr Airport, Helle
NO|SKN|Hadsel (Stokmarknes Airport, Skagen)
NO|SRP|Leirvik (Stord Airport, Srstokken)
NO|SOJ|Srkjosen Airport
NO|VAW|Vard Airport, Svartnes
NO|SSJ|Alstahaug (Sandnessjen Airport, Stokka)
NO|TOS|Troms Airport
NO|TRF|Sandefjord(Torp) (Sandefjord Airport, Torp)
NO|TRD|Trondheim Airport, Vrnes
NO|VDS|Vads Airport
NO|SVG|Stavanger Airport, Sola
PL|BZG|Ignacy Jan Paderewski Bydgoszcz Airport
PL|GDN|Gdansk Lech Waesa Airport
PL|KRK|Balice (Krakow John Paul II International Airport)
PL|KTW|Katowice Wojciech Korfanty International Airport
PL|LUZ|Lublin Airport
PL|LCJ|odz Wadysaw Reymont Airport
PL|WMI|Nowy Dwor Mazowiecki (Warsaw Modlin Airport)
PL|POZ|Poznan-awica Airport
PL|RDO|Warsaw Radom Airport
PL|RZE|Rzeszow-Jasionka Airport
PL|SZZ|Szczecin(Glewice) (Solidarity Szczecin-Goleniow Airport)
PL|SZY|Szymany (Olsztyn-Mazury Airport)
PL|WAW|Warsaw Chopin Airport
PL|WRO|Copernicus Wrocaw Airport
PL|IEG|Nowe Kramsko (Zielona Gora-Babimost Airport)
SE|RNB|Ronneby Airport
SE|GOT|Goteborg Landvetter Airport
SE|JKG|Jonkoping Airport
SE|THN|Trollhattan-Vanersborg Airport
SE|MXX|Mora Airport
SE|NYO|Nykoping (Stockholm Skavsta Airport)
SE|SCR|Malung-Salen (Scandinavian Mountains Airport)
SE|KLR|Kalmar Airport
SE|MMX|Malmo Sturup Airport
SE|HAD|Halmstad Airport
SE|VXO|Vaxjo Kronoberg Airport
SE|GEV|Gallivare Airport
SE|KRF|Nyland (Kramfors-Solleftea Hoga Kusten Airport)
SE|LYC|Lycksele Airport
SE|SDL|Sundsvall/ Harnosand (Sundsvall-Harnosand Airport)
SE|OER|Ornskoldsvik Airport
SE|KRN|Kiruna Airport
SE|SFT|Skelleftea Airport
SE|UME|Umea Airport
SE|VHM|Vilhelmina South Lapland Airport
SE|AJR|Arvidsjaur Airport
SE|OSD|Are Ostersund Airport
SE|ORB|Orebro Airport
SE|KSD|Karlstad Airport
SE|VST|Stockholm / Vasteras (Stockholm Vasteras Airport)
SE|LLA|Lulea Airport
SE|ARN|Stockholm-Arlanda Airport
SE|BMA|Stockholm-Bromma Airport
SE|BLE|Borlange (Dala Airport)
SE|LPI|Linkoping City Airport
SE|NRK|Norrkoping Airport
SE|TYF|Torsby Airport
SE|VBY|Visby Airport
SE|AGH|Angelholm-Helsingborg Airport
DE|FCN|Wurster Nordseekuste (Sea-Airport Cuxhaven/Nordholz / Nordholz Naval Airbase)
DE|RLG|Rostock-Laage Airport
LV|RIX|Riga International Airport
LT|KUN|Kaunas International Airport
LT|PLQ|Palanga International Airport
LT|VNO|Vilnius International Airport
ZA|BFN|Bloemfontein (Bram Fischer International Airport)
ZA|CPT|Cape Town International Airport
ZA|ELS|East London (King Phalo Airport)
ZA|GRJ|George Airport
ZA|HDS|Eastgate Airport / Air Force Base Hoedspruit
ZA|KIM|Kimberley Airport
ZA|MQP|Mbombela (Kruger Mpumalanga International Airport)
ZA|HLA|Johannesburg (Lanseria International Airport)
ZA|DUR|Durban (King Shaka International Airport)
ZA|MGH|Margate Airport
ZA|MBD|Mafeking (George Dick Montshioa Airport)
ZA|MZQ|Mkuze Airport
ZA|JNB|Johannesburg (O.R. Tambo International Airport)
ZA|PLZ|Gqeberha (Port Elizabeth) (Chief Dawid Stuurman International Airport)
ZA|PHW|Phalaborwa (Hendrik Van Eck Airport)
ZA|PZB|Pietermaritzburg Airport
ZA|PTG|Polokwane International Airport
ZA|RCB|Richards Bay Airport
ZA|SIS|Sishen Airport
ZA|SZK|Skukuza Airport
ZA|UTN|Upington Airport
ZA|UTT|Mthatha (K. D. Matanzima Airport)
BW|FRW|Francistown (Phillip Gaonwe Matante International Airport)
BW|BBK|Kasane International Airport
BW|MUB|Maun International Airport
BW|GBE|Gaborone (Sir Seretse Khama International Airport)
CG|BZV|Brazzaville (Maya-Maya International Airport)
CG|PNR|Pointe Noire (Antonio Agostinho-Neto International Airport)
SZ|SHO|Mpaka (King Mswati III International Airport)
CF|BGF|Bangui M'Poko International Airport
GQ|BSG|Bata International Airport
GQ|GEM|Mengomeyen (President Obiang Nguema International Airport)
GQ|SSG|Malabo International Airport
SH|ASI|Cat Hill (RAF Ascension Island)
SH|HLE|Jamestown (Saint Helena International Airport)
MU|MRU|Plaine Magnien (Sir Seewoosagur Ramgoolam International Airport)
MU|RRG|Port Mathurin (Sir Charles Gaetan Duval Airport)
CM|DLA|Douala International Airport
CM|MVR|Maroua (Salak Airport)
CM|NGE|N'Gaoundere Airport
CM|GOU|Garoua International Airport
CM|NSI|Yaounde Nsimalen International Airport
ZM|LVI|Livingstone (Harry Mwanga Nkumbula International Airport)
ZM|LUN|Lusaka (Kenneth Kaunda International Airport)
ZM|MFU|Mfuwe International Airport
ZM|NLA|Ndola (Simon Mwansa Kapwepwe International Airport)
KM|HAH|Moroni (Prince Said Ibrahim International Airport)
KM|AJN|Ouani Airport
YT|DZA|Dzaoudzi Pamandzi International Airport
RE|RUN|Sainte-Marie (Roland Garros Airport)
RE|ZSE|Saint-Pierre Pierrefonds Airport
MG|TNR|Antananarivo (Ivato International Airport)
MG|SMS|Vohilava (Sainte Marie Airport)
MG|TMM|Toamasina Ambalamanasy Airport
MG|MOQ|Morondava Airport
MG|DIE|Antisiranana (Arrachart Airport)
MG|MJN|Mahajanga (Amborovy Airport)
MG|NOS|Nosy Be International Airport
MG|BPY|Besalampy Airport
MG|WMN|Maroantsetra Airport
MG|SVB|Sambava Airport
MG|FTU|Tolanaro Airport
MG|MNJ|Mananjary Airport
MG|TLE|Toliara Airport
AO|SSY|Mbanza Congo Airport
AO|NBJ|Luanda (Icolo e Bengo) (Dr. Antonio Agostinho Neto International Airport)
AO|CAB|Cabinda Airport
AO|CBT|Catumbela Airport
AO|DUE|Chitato (Dundo Airport)
AO|VPE|Ngiva (Ngjiva Pereira Airport)
AO|NOV|Huambo (Albano Machado Airport)
AO|MEG|Malanje Airport
AO|SPP|Menongue Airport
AO|MSZ|Mocamedes (Welwitschia Mirabilis International Airport)
AO|GXG|Negage Airport
AO|SZA|Soyo Airport
AO|SDD|Lubango Mukanka International Airport
GA|OYE|Oyem Airport
GA|POG|Port Gentil International Airport
GA|MKU|Makokou Airport
GA|LBV|Libreville Leon M'ba International Airport
GA|MVB|Franceville (M'Vengue El Hadj Omar Bongo Ondimba International Airport)
ST|PCP|Sao Tome & Principe (Principe Airport)
ST|TMS|Sao Tome International Airport
MZ|BEW|Beira International Airport
MZ|VPY|Chimoio Airport
MZ|INH|Inhambane Airport
MZ|VXC|Lichinga Airport
MZ|MPM|Maputo Airport
MZ|MNC|Nacala International Airport
MZ|APL|Nampula Airport
MZ|POL|Pemba Airport
MZ|UEL|Quelimane Airport
MZ|TET|Tete Airport
MZ|VNX|Vilanculo (Vilankulo Airport)
SC|SEZ|Victoria (Seychelles International Airport)
SC|PRI|Praslin Island Airport
TD|NDJ|N'Djamena International Airport
ZW|BUQ|Bulawayo (Joshua Mqabuko Nkomo International Airport)
ZW|VFA|Victoria Falls International Airport
ZW|HRE|Harare (Robert Gabriel Mugabe International Airport)
ZW|KAB|Kariba Airport
MW|BLZ|Blantyre (Chileka International Airport)
MW|LLW|Lumbadzi (Kamuzu International Airport)
LS|MSU|Maseru(Mazenod) (Moshoeshoe I International Airport)
NA|MPA|Mpacha (Katima Mulilo Airport)
NA|LUD|Luderitz Airport
NA|OND|Ondangwa Airport
NA|OMD|Oranjemund Airport
NA|NDU|Rundu Airport
NA|WVB|Walvis Bay(Rooikop) (Walvis Bay International Airport)
NA|ERS|Windhoek (Eros Airport)
NA|WDH|Windhoek (Hosea Kutako International Airport)
CD|FIH|Kinshasa (Ndjili International Airport)
CD|FDU|Bandundu Airport
CD|KKW|Kikwit Airport
CD|MDK|Mbandaka Airport
CD|BDT|Gbadolite Airport
CD|GMA|Gemena Airport
CD|FKI|Kisangani (Bangoka International Airport)
CD|IRP|Isiro (Matari Airport)
CD|BUX|Bunia Airport
CD|GOM|Goma International Airport
CD|KND|Kindu Airport
CD|FBM|Lubumbashi International Airport
CD|KWZ|Kolwezi Airport
CD|FMI|Kalemie Airport
CD|KGA|Kananga Airport
CD|MJM|Mbuji Mayi Airport
ML|BKO|Bamako (Modibo Keita International Airport)
ML|GAQ|Gao International Airport
ML|KYS|Kayes Dag Dag Airport
ML|MZI|Sevare (Mopti Airport)
ML|TOM|Timbuktu (Tombouktou Airport)
GM|BJL|Banjul (Yundum) (Banjul International Airport)
ES|FUE|El Matorral (Fuerteventura Airport)
ES|VDE|El Hierro Island (El Hierro Airport)
ES|SPC|Sta Cruz de la Palma, La Palma Island (La Palma Airport)
ES|LPA|Gran Canaria Island (Gran Canaria Airport)
ES|ACE|San Bartolome (Cesar Manrique-Lanzarote Airport)
ES|TFS|Tenerife Sur Airport
ES|TFN|Tenerife Norte-Ciudad de La Laguna Airport
ES|MLN|Melilla Airport
SL|FNA|Freetown (Lungi-Town) (Lungi International Airport)
GW|OXB|Bissau (Osvaldo Vieira International Airport)
GL|JJU|Qaqortoq Airport
LR|MLW|Monrovia (Spriggs Payne Airport)
LR|ROB|Monrovia (Roberts International Airport)
MA|AGA|Agadir (Temsia) (Al Massira Airport)
MA|TTA|Tan Tan Airport
MA|OZG|Zagora Airport
MA|UAR|Bouarfa Airport
MA|FEZ|Fes Saiss International Airport
MA|ERH|Errachidia (Moulay Ali Cherif Airport)
MA|OUD|Ahl Angad (Oujda Angads Airport)
EH|SMW|Smara Airport
MA|BEM|Oulad Yaich (Beni Mellal Airport)
MA|RBA|Rabat-Sale Airport
EH|VIL|Dakhla Airport
MA|ESU|Essaouira-Mogador Airport
EH|EUN|El Aaiun (Laayoune Hassan I International Airport)
MA|CMN|Casablanca (Mohammed V International Airport)
MA|NDR|Nador Al Aaroui International Airport
MA|RAK|Marrakesh Menara Airport
MA|OZZ|Ouarzazate International Airport
MA|AHU|Al Hoceima (Cherif Al Idrissi Airport)
MA|TTU|Tetouan (Sania Ramel Airport)
MA|TNG|Tangier Ibn Battuta Airport
SN|DSS|Dakar (Blaise Diagne International Airport)
SN|ZIG|Ziguinchor Airport
SN|CSK|Cap Skirring Airport
MR|NKC|Nouakchott-Oumtounsy International Airport
MR|NDB|Nouadhibou International Airport
MR|OUZ|Zouerate (Tazadit Airport)
GN|CKY|Conakry (Ahmed Sekou Toure International Airport)
CV|SID|Espargos (Amilcar Cabral International Airport)
CV|BVC|Rabil (Aristides Pereira International Airport)
CV|MMO|Vila do Maio (Maio Airport)
CV|RAI|Praia (Nelson Mandela International Airport)
CV|SNE|Preguica Airport
CV|VXE|Sao Pedro (Cesaria Evora International Airport)
ET|ADD|Addis Ababa Bole International Airport
ET|AMH|Arba Minch Airport
ET|AXU|Axum Airport
ET|BJR|Bahir Dar Airport
ET|DIR|Dire Dawa (Aba Tenna Dejazmach Yilma International Airport)
ET|GMB|Gambela Airport
ET|GDQ|Azezo (Gondar Airport)
ET|GDE|Gode Airport
ET|JIJ|Jijiga (Gerad Wilwal International Airport)
ET|BCO|Jinka Airport
ET|JIM|Jimma Airport
ET|ABK|Kebri Dahar Airport
ET|AWA|Hawassa International Airport
ET|MQX|Mekele Alula Aba Nega Airport
ET|ASO|Asosa Airport
BI|BJM|Bujumbura Melchior Ndadaye International Airport
BI|GID|Gitega Airport
SO|BSA|Bosaso (Bender Qassim International Airport)
SO|HGA|Hargeisa (Egal International Airport)
SO|BBO|Berbera Airport
SO|MGQ|Mogadishu (Aden Adde International Airport)
DJ|JIB|Djibouti City (Djibouti-Ambouli Airport)
EG|DBB|El Alamein International Airport
EG|AAC|El Arish International Airport
EG|ATZ|Asyut International Airport
EG|HBE|Alexandria International Airport, EG
EG|ABS|Abu Simbel Airport
EG|CAI|Cairo International Airport
EG|CCE|New Cairo (Capital International Airport)
EG|HRG|Hurghada International Airport
EG|LXR|Luxor International Airport
EG|RMF|Marsa Alam International Airport
EG|MUH|Marsa Matruh (Mersa Matruh International Airport)
EG|PSD|Port Said International Airport
EG|HMB|Suhaj International Airport
EG|SSH|Sharm El Sheikh International Airport
EG|ASW|Aswan International Airport
EG|SPX|Al Jiza (Sphinx International Airport)
EG|TCP|Taba International Airport
ER|ASM|Asmara International Airport
SS|JUB|Juba International Airport
KE|ASV|Ol Tukai (Amboseli Airport)
KE|EDL|Eldoret International Airport
KE|NBO|Nairobi (Jomo Kenyatta International Airport)
KE|KIS|Kisumu International Airport
KE|LAU|Lamu (Manda Airport)
KE|MYD|Malindi International Airport
KE|MBA|Mombasa (Moi International Airport)
KE|MRE|Mara Serena Lodge Airstrip
KE|NYK|Gathiuru (Nanyuki Civil Airport)
KE|WIL|Nairobi Wilson Airport
KE|WJR|Wajir Airport
LY|AKF|Kufra Airport
LY|BEN|Benina International Airport
LY|MJI|Tripoli (Mitiga International Airport)
LY|LAQ|Al Albraq (Al Abraq International Airport)
LY|SEB|Sabha Airport
LY|LTD|Ghadames Airport
RW|KGL|Kigali International Airport
RW|KME|Kamembe Airport
SD|DOG|Dongola Airport
SD|ELF|El Fasher Airport
SD|KSL|Kassala Airport
SD|UYL|Nyala Airport
SD|EBD|El-Obeid Airport
SD|PZU|Port Sudan New International Airport
SD|KRT|Khartoum International Airport
SS|MAK|Malakal International Airport
SS|WUU|Wau Airport
TZ|ARK|Arusha Airport
TZ|DAR|Dar es Salaam (Julius Nyerere International Airport)
TZ|DOD|Dodoma Airport
TZ|MBI|Mbeya (Songwe Airport)
TZ|JRO|Arusha (Kilimanjaro International Airport)
TZ|MYW|Mtwara Airport
TZ|MWZ|Mwanza International Airport
TZ|TGT|Tanga Airport
TZ|ZNZ|Zanzibar (Abeid Amani Karume International Airport)
UG|RUA|Arua Airport
UG|EBB|Entebbe International Airport
UG|ULU|Gulu Airport
UG|SRT|Soroti Airport
ID|DHX|Kediri (Dhoho International Airport)
ID|UGU|Bilogai (Bilorai Airport)
IN|AYJ|Faizabad (Maharshi Valmiki International Airport)
IN|AVR|Amravati Airport
IN|SDW|Chipi (Sindhudurg Airport)
IN|NMI|Navi Mumbai International Airport
IN|HGI|Itanagar Donyi Polo Hollongi Airport
IN|DXN|Gautam Buddha Nagar (Noida International Airport)
IN|AHA|Ambikapur (Maa Mahamaya Airport)
US|BLD|Boulder City Municipal Airport
US|ABE|Allentown/Bethlehem (Lehigh Valley International Airport)
US|ABI|Abilene Regional Airport
US|ABQ|Albuquerque International Sunport
US|ABR|Aberdeen Regional Airport
US|ABY|Albany (Southwest Georgia Regional Airport)
US|ACK|Nantucket Memorial Airport
US|ACT|Waco Regional Airport
US|ACV|Arcata/Eureka (California Redwood Coast-Humboldt County Airport)
US|ACY|Atlantic City International Airport
US|AEX|Alexandria International Airport, US
US|AGS|Augusta Regional At Bush Field
US|AIA|Alliance Municipal Airport
US|ALB|Albany International Airport
US|ALO|Waterloo Regional Airport
US|ALS|Alamosa (San Luis Valley Regional Airport/Bergman Field)
US|ALW|Walla Walla Regional Airport
US|AMA|Rick Husband Amarillo International Airport
US|AOO|Altoona Blair County Airport
US|APF|Naples Municipal Airport
US|APN|Alpena County Regional Airport
US|ART|Watertown International Airport
US|ASE|Aspen-Pitkin County Airport (Sardy Field)
US|ATL|Hartsfield Jackson Atlanta International Airport
US|ATW|Appleton International Airport
US|ATY|Watertown Regional Airport
US|AUG|Augusta State Airport
US|AUS|Austin Bergstrom International Airport
US|AVL|Asheville Regional Airport
US|AVP|Wilkes-Barre/Scranton International Airport
US|AZO|Kalamazoo/Battle Creek International Airport
US|BKG|Branson Airport
US|BDL|Hartford (Bradley International Airport)
US|BED|Bedford (Laurence G Hanscom Field)
US|BFD|Bradford Regional Airport
US|BFF|Scottsbluff (Western Neb. Rgnl/William B. Heilig Airport)
US|BFI|Seattle (King County International Airport - Boeing Field)
US|BFL|Bakersfield (Meadows Field)
US|BGM|Greater Binghamton/Edwin A Link field
US|BGR|Bangor International Airport
US|BHB|Hancock County-Bar Harbor Airport
US|BHM|Birmingham-Shuttlesworth International Airport
US|BIH|Bishop (Eastern Sierra Regional Airport)
US|BIL|Billings Logan International Airport
US|BIS|Bismarck Municipal Airport
US|BKW|Beaver (Raleigh County Memorial Airport)
US|BLI|Bellingham International Airport
US|BLV|Belleville (Scott AFB/Midamerica Airport)
US|BMI|Bloomington/Normal (Central Illinois Regional Airport at Bloomington-Normal)
US|BNA|Nashville International Airport
US|BOI|Boise Air Terminal/Gowen Field
US|BOS|Boston Logan International Airport
US|BPT|Beaumont/Port Arthur (Jack Brooks Regional Airport)
US|BQK|Brunswick Golden Isles Airport
US|BRD|Brainerd Lakes Regional Airport
US|BRL|Burlington (Southeast Iowa Regional Airport)
US|BRO|Brownsville South Padre Island International Airport
US|BTM|Butte (Bert Mooney Airport)
US|BTR|Baton Rouge Metropolitan Airport
US|BTV|Patrick Leahy Burlington International Airport
US|BUF|Buffalo Niagara International Airport
US|BUR|Hollywood Burbank/Bob Hope Airport
US|BWI|Baltimore/Washington International Thurgood Marshall Airport
US|BZN|Bozeman Yellowstone International Airport
US|CAE|Columbia Metropolitan Airport
US|CAK|Akron Canton Regional Airport
US|CCR|Concord (Buchanan Field)
US|CDC|Cedar City Regional Airport
US|CDR|Chadron Municipal Airport
US|CEC|Crescent City (Jack Mc Namara Field Airport)
US|CEZ|Cortez Municipal Airport
US|CGI|Cape Girardeau Regional Airport
US|CHA|Chattanooga Metropolitan Airport (Lovell Field)
US|CHO|Charlottesville Albemarle Airport
US|CHS|Charleston International Airport
US|CID|Cedar Rapids (The Eastern Iowa Airport)
US|CIU|Kincheloe (Chippewa County International Airport)
US|CKB|Bridgeport (North Central West Virginia Airport)
US|CLE|Cleveland Hopkins International Airport
US|CLL|College Station (Easterwood Field)
US|CLT|Charlotte Douglas International Airport
US|CMH|John Glenn Columbus International Airport
US|CMI|Savoy (University of Illinois Willard Airport)
US|CMX|Hancock (Houghton County Memorial Airport)
US|CNM|Carlsbad (Cavern City Air Terminal)
US|CNY|Moab (Canyonlands Regional Airport)
US|COD|Cody (Yellowstone Regional Airport)
US|COS|Colorado Springs Airport
US|COU|Columbia Regional Airport
US|CPR|Casper-Natrona County International Airport
US|CRP|Corpus Christi International Airport
US|CLD|Carlsbad (McClellan-Palomar Airport)
US|CRW|Charleston (Yeager Airport)
US|CSG|Columbus Airport
US|CVG|Cincinnati / Covington (Cincinnati Northern Kentucky International Airport)
US|CVN|Clovis Municipal Airport
US|CWA|Mosinee (Central Wisconsin Airport)
US|CYS|Cheyenne Regional Jerry Olson Field
US|DAB|Daytona Beach International Airport
US|DAL|Dallas Love Field
US|DAY|James M. Cox Dayton International Airport
US|DBQ|Dubuque Regional Airport
US|DCA|Ronald Reagan Washington National Airport
US|DDC|Dodge City Regional Airport
US|DEC|Decatur Airport
US|DEN|Denver International Airport
US|DFW|Dallas-Fort Worth (Dallas Fort Worth International Airport)
US|DHN|Dothan Regional Airport
US|DIK|Dickinson Theodore Roosevelt Regional Airport
US|DLH|Duluth International Airport
US|DOV|Dover Civil Air Terminal/Dover Air Force Base
US|DRO|Durango La Plata County Airport
US|DSM|Des Moines International Airport
US|DSI|Destin Executive Airport
US|DTW|Detroit Metropolitan Wayne County Airport
US|DUJ|DuBois Regional Airport
US|DVL|Devils Lake Regional Airport
US|EAR|Kearney Regional Airport
US|EAT|Wenatchee (Pangborn Memorial Airport)
US|EAU|Eau Claire (Chippewa Valley Regional Airport)
US|ECP|Panama City Beach (Northwest Florida Beaches International Airport)
US|EGE|Eagle County Regional Airport
US|EKO|Elko Regional Airport
US|ELD|El Dorado (South Arkansas Regional Airport at Goodwin Field)
US|ELM|Elmira/Corning (Elmira Corning Regional Airport)
US|ELP|El Paso International Airport
US|ERI|Erie International Tom Ridge Field
US|ESC|Escanaba (Delta County Airport)
US|EUG|Eugene Airport
US|EVV|Evansville Regional Airport
US|EWB|New Bedford Regional Airport
US|EWN|New Bern (Coastal Carolina Regional Airport)
US|EWR|Newark Liberty International Airport
US|EYW|Key West International Airport
US|FAR|Fargo (Hector International Airport)
US|FAT|Fresno Yosemite International Airport
US|FAY|Fayetteville Regional Airport - Grannis Field
US|FRD|Friday Harbor Airport
US|FLG|Flagstaff Pulliam Airport
US|FLL|Fort Lauderdale Hollywood International Airport
US|FLO|Florence Regional Airport
US|FNT|Flint (Bishop International Airport)
US|FOD|Fort Dodge Regional Airport
US|FSD|Sioux Falls Regional Airport
US|FSM|Fort Smith Regional Airport
US|FTW|Fort Worth Meacham International Airport
US|FWA|Fort Wayne International Airport
US|GCC|Gillette (Northeast Wyoming Regional Airport)
US|GCK|Garden City Regional Airport
US|GCN|Grand Canyon - Tusayan (Grand Canyon National Park Airport)
US|GDV|Glendive (Dawson Community Airport)
US|GEG|Spokane International Airport
US|GFK|Grand Forks International Airport
US|GGG|Longview (East Texas Regional Airport)
US|GGW|Glasgow Valley County Airport Wokal Field
US|GJT|Grand Junction Regional Airport
US|GLH|Greenville (Mid Delta Regional Airport)
US|GNV|Gainesville Regional Airport
US|FCA|Kalispell (Glacier Park International Airport)
US|GPT|Gulfport Biloxi International Airport
US|GRB|Green Bay (Austin Straubel International Airport)
US|GRI|Grand Island (Central Nebraska Regional Airport)
US|GRK|Fort Cavazos (Killeen Regional Airport / Robert Gray Army Airfield)
US|GRR|Grand Rapids (Gerald R. Ford International Airport)
US|GSO|Greensboro (Piedmont Triad International Airport)
US|GSP|Greenville/Greer/Spartanburg (Greenville-Spartanburg International Airport)
US|GTF|Great Falls International Airport
US|GTR|Columbus/W Point/Starkville (Golden Triangle Regional Airport)
US|GUC|Gunnison Crested Butte Regional Airport
US|GUP|Gallup Municipal Airport
US|GYY|Gary/Chicago International Airport
KH|DSY|Ta Noun (Dara Sakor International Airport)
KH|KTI|Phnom Penh (Boeng Khyang) (Techo International Airport)
US|HDN|Hayden (Yampa Valley Airport)
US|HGR|Hagerstown Regional Richard A Henson Field
US|HHR|Jack Northrop Field Hawthorne Municipal Airport
US|HIB|Hibbing (Range Regional Airport)
US|HII|Lake Havasu City Airport
US|HLN|Helena Regional Airport
US|HOB|Hobbs (Lea County Regional Airport)
US|HOT|Hot Springs (Memorial Field Airport)
US|HOU|Houston (William P. Hobby Airport)
US|HPN|White Plains (Westchester County Airport)
US|HRL|Harlingen (Valley International Airport)
US|HRO|Harrison (Boone County Airport)
US|HSV|Huntsville International Airport
US|HTS|Huntington (Tri-State Airport / Milton J. Ferguson Field)
US|HVN|Tweed New Haven Airport
US|HVR|Havre City County Airport
US|HHH|Hilton Head Island (Hilton Head Airport)
US|HYA|Hyannis (Cape Cod Gateway Airport)
US|HYS|Hays Regional Airport
US|IAD|Washington Dulles International Airport
US|IAG|Niagara Falls International Airport
US|IAH|Houston (George Bush Intercontinental Airport)
US|ICT|Wichita Dwight D. Eisenhower National Airport
US|IDA|Idaho Falls Regional Airport
US|ILG|Wilmington Airport
US|ILM|Wilmington International Airport
US|IMT|Kingsford (Ford Airport)
US|IND|Indianapolis International Airport
US|INL|International Falls (Falls International Airport)
US|IPL|Imperial County Airport
US|IPT|Williamsport Regional Airport
US|IRK|Kirksville Regional Airport
US|ISP|Islip (Long Island MacArthur Airport)
US|ITH|Ithaca Tompkins Regional Airport
US|AZA|Mesa Gateway Airport
US|JAC|Jackson Hole Airport
US|JAN|Jackson-Medgar Wiley Evers International Airport
US|JAX|Jacksonville International Airport
US|JBR|Jonesboro Municipal Airport
US|JFK|New York (John F. Kennedy International Airport)
US|JLN|Joplin Regional Airport
US|JMS|Jamestown Regional Airport
US|USA|Concord-Padgett Regional Airport
US|JST|John Murtha Johnstown Cambria County Airport
US|LAF|West Lafayette (Purdue University Airport)
US|LAL|Lakeland Linder International Airport
US|LAN|Lansing (Capital Region International Airport)
US|LAR|Laramie Regional Airport
US|LAS|Las Vegas (Harry Reid International Airport)
US|LAW|Lawton Fort Sill Regional Airport
US|LAX|Los Angeles International Airport
US|LBB|Lubbock Preston Smith International Airport
US|LBE|Latrobe (Arnold Palmer Regional Airport)
US|LBF|North Platte Regional Airport Lee Bird Field
US|LBL|Liberal Mid-America Regional Airport
US|LCH|Lake Charles Regional Airport
US|LCK|Columbus (Rickenbacker International Airport)
US|LEB|Lebanon Municipal Airport
US|LEX|Lexington (Blue Grass Airport)
US|LFT|Lafayette Regional Airport
US|LGA|New York (LaGuardia Airport)
US|LGB|Long Beach International Airport
US|LIT|Little Rock (Bill & Hillary Clinton National Airport/Adams Field)
US|LNK|Lincoln Airport
US|LNS|Lancaster Airport
US|LRD|Laredo International Airport
US|LRU|Las Cruces International Airport
US|LSE|La Crosse Regional Airport
US|LUK|Cincinnati Municipal Airport Lunken Field
US|LWB|Lewisburg (Greenbrier Valley Airport)
US|LWS|Lewiston Nez Perce County Airport
US|LYH|Lynchburg Regional Airport - Preston Glenn Field
US|MAF|Midland International Air and Space Port
US|MBS|Freeland (MBS International Airport)
US|MCE|Merced Regional Macready Field
US|MCI|Kansas City International Airport
US|MCK|McCook Ben Nelson Regional Airport
US|MCN|Macon (Middle Georgia Regional Airport)
US|MCO|Orlando International Airport
US|MCW|Mason City Municipal Airport
US|MDT|Harrisburg International Airport
US|MDW|Chicago Midway International Airport
US|MEI|Key Field / Meridian Regional Airport
US|MEM|Memphis (Frederick W. Smith International Airport)
US|MFE|McAllen Miller International Airport
US|MFR|Rogue Valley International-Medford Airport
US|MGC|Michigan City Municipal Airport
US|MGM|Montgomery Regional (Dannelly Field) Airport
US|MGW|Morgantown Municipal Airport Walter L. (Bill) Hart Field
US|MHK|Manhattan Regional Airport
US|MHT|Manchester-Boston Regional Airport
US|MIA|Miami International Airport
US|MKE|Milwaukee (General Mitchell International Airport)
US|MKG|Muskegon County Airport
US|MKL|Jackson (McKellar-Sipes Regional Airport)
US|MLB|Melbourne Orlando International Airport
US|MLI|Moline (Quad City International Airport)
US|MLU|Monroe Regional Airport
US|MMH|Mammoth Lakes (Mammoth Yosemite Airport)
US|MOB|Mobile Regional Airport
US|MOT|Minot International Airport
US|MRY|Monterey Regional Airport
US|MSL|Muscle Shoals (Northwest Alabama Regional Airport)
US|MSN|Madison (Dane County Regional Truax Field)
US|MSO|Missoula Montana Airport
US|MSP|Minneapolis-Saint Paul International Airport / Wold-Chamberlain Field
US|MSS|Massena International Airport Richards Field
US|MSY|Louis Armstrong New Orleans International Airport
US|MTJ|Montrose Regional Airport
US|MWA|Marion (Veterans Airport of Southern Illinois)
US|MWL|Mineral Wells Regional Airport
US|MYL|McCall Municipal Airport
US|MYR|Myrtle Beach International Airport
US|YUM|Yuma International Airport / Marine Corps Air Station Yuma
US|OAJ|Richlands (Albert J Ellis Airport)
US|OAK|Oakland San Francisco Bay Airport
US|OGD|Ogden Hinckley Airport
US|OGS|Ogdensburg International Airport
US|OKC|Oklahoma City (OKC Will Rogers World Airport)
US|OLF|Wolf Point (L M Clayton Airport)
US|OLM|Olympia Regional Airport
US|OMA|Omaha (Eppley Airfield)
US|ONT|Ontario International Airport
US|OPF|Miami-Opa Locka Executive Airport
US|ORD|Chicago O'Hare International Airport
US|ORF|Norfolk International Airport
US|ORH|Worcester Regional Airport
US|ESD|Eastsound (Orcas Island Airport)
US|OTH|North Bend (Southwest Oregon Regional Airport)
US|OWB|Owensboro Daviess County Airport
US|OCE|Ocean City Municipal Airport
US|PAE|Everett (Seattle Paine Field International Airport)
US|PAH|Paducah (Barkley Regional Airport)
US|PBG|Plattsburgh International Airport
US|DJT|West Palm Beach (President Donald J. Trump International Airport)
US|PDK|Atlanta (DeKalb Peachtree Airport)
US|PDT|Eastern Oregon Regional Airport at Pendleton
US|PDX|Portland International Airport
US|PGA|Page Municipal Airport
US|PGD|Punta Gorda Airport
US|PGV|Pitt-Greenville Airport
US|PHF|Newport News Williamsburg International Airport
US|PHL|Philadelphia International Airport
US|PHX|Phoenix Sky Harbor International Airport
US|PIA|General Wayne A. Downing Peoria International Airport
US|PIB|Moselle (Hattiesburg Laurel Regional Airport)
US|PIE|Pinellas Park (St. Petersburg Clearwater International Airport)
US|PIH|Pocatello Regional Airport
US|PIR|Pierre Regional Airport
US|PIT|Pittsburgh International Airport
US|PKB|Parkersburg (Williamstown) (Mid Ohio Valley Regional Airport)
US|PLN|Pellston Regional Airport of Emmet County Airport
US|PNS|Pensacola International Airport
US|PQI|Presque Isle International Airport
US|PRC|Prescott Regional Airport - Ernest A. Love Field
US|PSC|Pasco (Tri Cities Airport)
US|PSM|Portsmouth International Airport at Pease
US|PSP|Palm Springs International Airport
US|PUB|Pueblo Memorial Airport
US|PUW|Pullman-Moscow Regional Airport
US|PVD|Providence/Warwick (Rhode Island T. F. Green International Airport)
US|PVU|Provo Municipal Airport
US|PWM|Portland International Jetport
US|RAP|Rapid City Regional Airport
US|RDD|Redding Municipal Airport
US|RDM|Redmond (Roberts Field)
US|RDU|Raleigh/Durham (Raleigh-Durham International Airport)
US|RFD|Chicago/Rockford (Chicago Rockford International Airport)
US|RHI|Rhinelander Oneida County Airport
US|RIC|Richmond International Airport
US|RIW|Riverton (Central Wyoming Regional Airport)
US|RKD|Rockland (Knox County Regional Airport)
US|RKS|Rock Springs (Southwest Wyoming Regional Airport)
US|RNO|Reno Tahoe International Airport
US|ROA|Roanoke-Blacksburg Regional Airport
US|ROC|Frederick Douglass Greater Rochester International Airport
US|ROW|Roswell Air Center Airport
US|RST|Rochester International Airport
US|RSW|Fort Myers (Southwest Florida International Airport)
US|RUT|Rutland - Southern Vermont Regional Airport
US|SAF|Santa Fe Municipal Airport
US|SAN|San Diego International Airport
US|SAT|San Antonio International Airport
US|SAV|Savannah Hilton Head International Airport
US|MQT|Gwinn (Marquette Sawyer Regional Airport)
US|SBA|Santa Barbara Municipal Airport
US|SBD|San Bernardino International Airport
US|SBN|South Bend International Airport
US|SBP|San Luis Obispo (San Luis County Regional Airport)
US|SBY|Salisbury Ocean City Wicomico Regional Airport
US|SCK|Stockton Metropolitan Airport
US|SDF|Louisville Muhammad Ali International Airport
US|SDY|Sidney - Richland Regional Airport
US|SEA|Seattle-Tacoma International Airport
US|SFB|Orlando Sanford International Airport
US|SFO|San Francisco International Airport
US|SGF|Springfield Branson National Airport
US|UST|St Augustine (Northeast Florida Regional Airport)
US|SGU|St George Regional Airport
US|SHD|Weyers Cave (Shenandoah Valley Regional Airport)
US|SHR|Sheridan County Airport
US|SHV|Shreveport Regional Airport
US|SJC|Mineta San Jose International Airport
US|SJT|San Angelo Regional Mathis Field
US|TSM|Taos Regional Airport
US|SLC|Salt Lake City International Airport
US|SLE|Salem-Willamette Valley Airport/McNary Field
US|SLK|Saranac Lake (Adirondack Regional Airport)
US|SLN|Salina Municipal Airport
US|SMF|Sacramento International Airport
US|SMN|Salmon (Lemhi County Airport)
US|SMX|Santa Maria Public Airport Captain G Allan Hancock Field
US|SNA|Santa Ana (John Wayne Orange County International Airport)
US|SOW|Show Low Regional Airport
US|SPI|Springfield (Abraham Lincoln Capital Airport)
US|SPS|Wichita Falls Municipal Airport / Sheppard Air Force Base
US|SQL|San Carlos Airport
US|SRQ|Sarasota/Bradenton (Sarasota Bradenton International Airport)
US|STC|Saint Cloud Regional Airport
US|STL|St Louis (St. Louis Lambert International Airport)
US|STS|Santa Rosa (Charles M. Schulz Sonoma County Airport)
US|SUN|Hailey (Friedman Memorial Airport)
US|SUX|Sioux City (Sioux Gateway Airport / Brigadier General Bud Day Field)
US|SVC|Silver City (Grant County Airport)
US|SWF|Newburgh (New York Stewart International Airport)
US|SWO|Stillwater Regional Airport
US|SYR|Syracuse Hancock International Airport
US|TBN|Fort Leonard Wood (Waynesville-St. Robert Regional Airport-Forney Field)
US|TEB|Teterboro Airport
US|TEX|Telluride Regional Airport
US|TIW|Tacoma Narrows Airport
US|TLH|Tallahassee International Airport
US|TOL|Eugene F. Kranz Toledo Express Airport
US|TPA|Tampa International Airport
US|TRI|Blountville (Tri-Cities Regional TN/VA Airport)
US|TKF|Truckee Tahoe Airport
US|TTN|Ewing Township (Trenton Mercer Airport)
US|TUL|Tulsa International Airport
US|TUP|Tupelo Regional Airport
US|TUS|Tucson International Airport
US|TVC|Traverse City (Cherry Capital Airport)
US|TVF|Thief River Falls Regional Airport
US|TWF|Twin Falls (Joslin Field Magic Valley Regional Airport)
US|TXK|Texarkana Regional Airport (Webb Field)
US|TYR|Tyler Pounds Regional Airport
US|TYS|Knoxville/Maryville (McGhee Tyson Airport)
US|UIN|Quincy Regional Airport Baldwin Field
US|SCE|State College Regional Airport
US|NPT|Newport State Airport
US|VCT|Victoria Regional Airport
US|VEL|Vernal Regional Airport
US|VLD|Valdosta Regional Airport
US|VPS|Valparaiso (Destin-Fort Walton Beach Airport)
US|VRB|Vero Beach Regional Airport
US|WST|Westerly State Airport
US|WYS|West Yellowstone (Yellowstone Airport)
US|XNA|Fayetteville/Springdale/Rogers (Northwest Arkansas National Airport)
US|XWA|Williston Basin International Airport
US|YKM|Yakima Air Terminal McAllister Field
LA|BOR|Ton Phueng (Bokeo International Airport)
AL|TIA|Rinas (Tirana International Airport Mother Teresa)
BG|BOJ|Burgas Airport
BG|PDV|Plovdiv International Airport
BG|SOF|Sofia Airport
BG|VAR|Varna Airport
CY|ECN|Tymbou (Kirklar) (Ercan International Airport)
CY|LCA|Larnaca International Airport
CY|PFO|Paphos International Airport
HR|DBV|Dubrovnik Ruer Boskovic Airport
HR|OSI|Osijek(Klisa) (Osijek Airport)
HR|PUY|Pula Airport
HR|RJK|Rijeka(Omisalj) (Rijeka Airport)
HR|BWK|Gornji Humac (Brac Airport)
HR|SPU|Split Saint Jerome Airport
HR|ZAG|Velika Gorica (Zagreb Franjo Tuman International Airport)
HR|ZAD|Zadar Airport
ES|ALC|Alicante-Elche Miguel Hernandez Airport
ES|LEI|Almeria Airport
ES|OVD|Ranon (Asturias Airport)
ES|ODB|Cordoba Airport
ES|BIO|Bilbao Airport
ES|BCN|Josep Tarradellas Barcelona-El Prat Airport
ES|BJZ|Badajoz Airport
ES|CDT|Castellon de la Plana (Castellon-Costa Azahar Airport)
ES|LCG|Culleredo (A Coruna Airport)
ES|ILD|Lleida-Alguaire Airport
ES|GRO|Girona-Costa Brava Airport
ES|GRX|F.G.L. Airport Granada-Jaen Airport
ES|IBZ|Ibiza (Eivissa) (Ibiza Airport)
ES|XRY|Jerez de la Frontera (Jerez Airport)
ES|LEN|La Virgen del Camino (Leon Airport)
ES|RJL|Logrono-Agoncillo Airport
ES|MAD|Adolfo Suarez Madrid-Barajas Airport
ES|AGP|Malaga-Costa del Sol Airport
ES|MAH|Mahon (Mao) (Menorca Airport)
ES|RMU|Corvera (Region of Murcia International Airport)
ES|PMI|Palma de Mallorca Airport
ES|PNA|Pamplona Airport
ES|REU|Reus Airport
ES|SLM|Salamanca Airport
ES|EAS|Hondarribia (San Sebastian Airport)
ES|SCQ|Santiago de Compostela (Santiago-Rosalia de Castro Airport)
ES|LEU|La Seu d'Urgell Pyrenees and Andorra (Pirineus - la Seu d'Urgel Airport)
ES|VLC|Valencia Airport
ES|VLL|Valladolid Airport
ES|VIT|Alava (Vitoria Airport)
ES|VGO|Vigo Airport
ES|SDR|Seve Ballesteros-Santander Airport
ES|ZAZ|Zaragoza Airport
ES|SVQ|Seville Airport
FR|BOD|Bordeaux-Merignac Airport
FR|EGC|Bergerac Dordogne-Perigord airport
FR|LRH|La Rochelle Ile de Re Airport
FR|PIS|Poitiers/Biard (Poitiers-Biard Airport)
FR|LIG|Limoges/Bellegarde (Limoges Airport)
FR|TLS|Toulouse/Blagnac (Toulouse-Blagnac Airport)
FR|PUF|Pau/Pyrenees (Uzein) (Pau Pyrenees Airport)
FR|LDE|Tarbes/Lourdes/Pyrenees (Tarbes-Lourdes-Pyrenees Airport)
FR|BIQ|Biarritz Pays Basque airport
FR|DCM|Castres Mazamet Airport
FR|RDZ|Rodez/Marcillac (Rodez-Aveyron Airport)
FR|DLE|Dole Tavaux Airport
FR|ETZ|Goin (Metz-Nancy-Lorraine Airport)
FR|BIA|Bastia-Poretta International airport
FR|CLY|Calvi Sainte Catherine Airport
FR|FSC|Figari Sud-Corse Airport
FR|AJA|Ajaccio Napoleon Bonaparte airport
FR|CMF|Chambery Aix les Bains airport
FR|CFE|Clermont-Ferrand Auvergne airport
FR|LYS|Colombier-Saugnieu, Rhone (Lyon Saint-Exupery Airport)
FR|NCY|Annecy Meythet airport
FR|GNB|Grenoble Alpes Isere Airport
FR|AUR|Aurillac airport
FR|CCF|Carcassonne Salvaza Airport
FR|MRS|Marignane, Bouches-du-Rhone (Marseille Provence Airport)
FR|NCE|Nice, Alpes-Maritimes (Nice-Cote d'Azur Airport)
FR|PGF|Perpignan/Rivesaltes (Perpignan-Rivesaltes (Llabanere) Airport)
FR|MPL|Montpellier/Mediterranee (Montpellier-Mediterranee Airport)
FR|BZR|Beziers Vias airport
FR|AVN|Avignon Caumont airport
FR|BVA|Beauvais-Tille airport
FR|XCR|Chalons en Champagne (Chalons Vatry airport)
FR|TUF|Tours, Indre-et-Loire (Tours Val de Loire Airport)
FR|CDG|Paris (Roissy-en-France, Val-d'Oise) (Charles de Gaulle International Airport)
FR|ORY|Paris (Orly, Val-de-Marne) (Paris-Orly Airport)
FR|LIL|Lesquin (Lille Airport)
FR|BES|Brest Bretagne airport
FR|DOL|Deauville Normandie airport
FR|CFR|Caen Carpiquet airport
FR|RNS|Saint-Jacques-de-la-Lande, Ille-et-Vilaine (Rennes-Saint-Jacques Airport)
FR|NTE|Nantes Atlantique Airport
FR|BSL|Bale / Mulhouse (EuroAirport Basel-Mulhouse-Freiburg)
FR|BVE|Brive Souillac airport
FR|SXB|Strasbourg Airport
FR|TLN|Hyeres, Var (Toulon-Hyeres Airport)
FR|FNI|Nimes/Garons (Nimes-Arles-Camargue Airport)
PM|FSP|Saint-Pierre Pointe-Blanche Airport
GR|AXD|Alexandroupolis (Alexandroupoli Democritus Airport)
GR|ATH|Spata-Artemida (Athens Eleftherios Venizelos International Airport)
GR|VOL|Nea Anchialos National Airport
GR|JKH|Chios Island National Airport
GR|IOA|Ioannina King Pyrrhus National Airport
GR|HER|Heraklion International Nikos Kazantzakis Airport
GR|EFL|Kefallinia Island (Kefalonia International Airport "Anna Pollatou")
GR|KLX|Kalamata Airport
GR|KGS|Kos Island (Kos International Airport "Ippokratis")
GR|AOK|Karpathos Island (Karpathos Airport)
GR|CFU|Kerkyra (Corfu) (Corfu Ioannis Kapodistrias International Airport)
GR|KVA|Kavala Alexander the Great International Airport
GR|KZI|Kozani National Airport Filippos
GR|JMK|Mykonos Island National Airport
GR|MJT|Mytilene International Airport
GR|PVK|Preveza (Aktion National Airport)
GR|RHO|Rhodes International Airport "Diagoras"
GR|GPA|Patras Araxos Agamemnon Airport
GR|CHQ|Souda (Chania International Airport)
GR|JSI|Skiathos Island National Airport
GR|SMI|Samos Island (Samos Airport)
GR|JTR|Santorini Island (Santorini International Airport)
GR|JSH|Crete Island (Sitia Airport)
GR|SKG|Thessaloniki Macedonia International Airport
GR|ZTH|Zakynthos International Airport "Dionysios Solomos"
HU|BUD|Budapest Liszt Ferenc International Airport
HU|DEB|Debrecen International Airport
HU|PEV|Pecs-Pogany International Airport
HU|SOB|Sarmellek (Heviz-Balaton Airport)
IT|CRV|Isola di Capo Rizzuto (KR) (Crotone Sant'Anna Pythagoras Airport)
IT|BRI|Bari Karol Wojtya International Airport
IT|FOG|Foggia (FG) (Foggia Gino Lisa Airport)
IT|PSR|Pescara (Abruzzo Airport)
IT|BDS|Brindisi Airport
IT|SUF|Lamezia Terme (CZ) (Lamezia Terme Sant'Eufemia International Airport)
IT|CIY|Comiso Airport
IT|CTA|Catania-Fontanarossa Airport
IT|LMP|Lampedusa Airport
IT|PNL|Pantelleria (TP) (Pantelleria Airport)
IT|PMO|Palermo (Falcone-Borsellino Airport)
IT|REG|Reggio Calabria Airport
IT|TPS|Trapani (TP) (Vincenzo Florio Airport Trapani-Birgi)
IT|AHO|Alghero-Fertilia Airport
IT|CAG|Cagliari Elmas Airport
IT|OLB|Olbia (SS) (Olbia Costa Smeralda Airport)
IT|MXP|Ferno (VA) (Milan Malpensa International Airport)
IT|BGY|Orio al Serio (BG) (Il Caravaggio International Airport)
IT|TRN|Caselle Torinese (TO) (Turin Airport)
IT|GOA|Genova (GE) (Genoa Cristoforo Colombo Airport)
IT|LIN|Segrate (MI) (Milano Linate Airport)
IT|PMF|Parma (PR) (Parma Airport)
IT|CUF|Levaldigi (CN) (Cuneo International Airport)
IT|BZO|Bolzano (BZ) (Bolzano Airport)
IT|BLQ|Bologna Guglielmo Marconi Airport
IT|TSF|Treviso (TV) (Treviso Airport)
IT|FRL|Forli (FC) (Forli-Luigi Ridolfi International Airport)
IT|VBS|Montichiari (BS) (Brescia Gabriele d'Annunzio Airport)
IT|TRS|Ronchi dei Legionari/Trieste (Trieste Airport)
IT|RMI|Rimini (RN) (Federico Fellini International Airport)
IT|VRN|Caselle (VR) (Verona Villafranca Valerio Catullo Airport)
IT|AOI|Falconara Marittima (AN) (Marche Airport)
IT|VCE|Venezia (VE) (Venice Marco Polo Airport)
IT|CIA|Rome (Ciampino-G. B. Pastine International Airport)
IT|FCO|Rome-Fiumicino Leonardo da Vinci International Airport
IT|QSR|Salerno Costa d'Amalfi Airport
IT|EBA|Campo nell'Elba (LI) (Marina di Campo Airport)
IT|NAP|Napoli (Naples International Airport)
IT|PSA|Pisa (PI) (Pisa International Airport)
IT|FLR|Firenze (FI) (Florence Airport, Peretola)
IT|PEG|Perugia (PG) (Perugia San Francesco d'Assisi - Umbria International Airport)
SI|LJU|Zgornji Brnik (Ljubljana Joze Pucnik Airport)
SI|MBX|Maribor Edvard Rusjan Airport
CZ|JCL|Ceske Budejovice South Bohemian Airport
CZ|KLV|Karlovy Vary Airport
CZ|OSR|Mosnov (Leos Janacek Airport Ostrava)
CZ|PED|Pardubice Airport
CZ|PRG|Vaclav Havel Airport Prague
CZ|BRQ|Brno-Turany Airport
IL|TLV|Tel Aviv (Ben Gurion International Airport)
IL|ETM|Eilat (Ramon International Airport)
IL|HFA|Uri Michaeli Haifa International Airport
MT|MLA|Valletta (Malta International Airport)
AT|GRZ|Feldkirchen bei Graz (Graz Airport)
AT|INN|Innsbruck Airport
AT|KLU|Klagenfurt am Worthersee (Klagenfurt Airport)
AT|LNZ|Linz-Horsching Airport
AT|SZG|Salzburg Airport
AT|VIE|Vienna International Airport
PT|SMA|Vila do Porto (Santa Maria Airport)
PT|BGC|Braganca Airport
PT|CAT|Cascais Airport
PT|FLW|Santa Cruz das Flores (Flores Airport)
PT|FAO|Faro - Gago Coutinho International Airport
PT|GRW|Santa Cruz da Graciosa (Graciosa Airport)
PT|HOR|Horta Airport
PT|TER|Praia da Vitoria (Lajes Airport)
PT|FNC|Funchal (Cristiano Ronaldo International Airport)
PT|PDL|Ponta Delgada (Joao Paulo II Airport)
PT|PIX|Pico Island (Pico Airport)
PT|PRM|Portimao Airport
PT|OPO|Porto (Francisco de Sa Carneiro Airport)
PT|PXO|Vila Baleira (Porto Santo Airport)
PT|LIS|Lisbon Humberto Delgado Airport
PT|SJZ|Velas (Sao Jorge Airport)
PT|VRL|Vila Real Airport
PT|VSE|Aerodromo Goncalves Lobato (Viseu Airport)
BA|BNX|Mahovljani (Banja Luka International Airport)
BA|OMO|Mostar International Airport
BA|SJJ|Sarajevo International Airport
BA|TZL|Dubrave Gornje (Tuzla International Airport)
RO|ARW|Arad International Airport
RO|BCM|Bacau George Enescu International Airport
RO|BAY|Tautii-Magheraus (Maramures International Airport)
RO|BBU|Bucharest Baneasa Aurel Vlaicu International Airport
RO|GHV|Brasov (Ghimbav) (Brasov-Ghimbav International Airport)
RO|CND|Constanta (Mihail Kogalniceanu International Airport)
RO|CLJ|Cluj-Napoca (Avram Iancu Cluj International Airport)
RO|CRA|Craiova International Airport
RO|IAS|Iasi International Airport
RO|OMR|Oradea International Airport
RO|OTP|Otopeni (Bucharest Henri Coanda International Airport)
RO|SBZ|Sibiu International Airport
RO|SUJ|Satu Mare International Airport
RO|SCV|Suceava Stefan cel Mare International Airport
RO|TGM|Recea (Targu Mures Transilvania International Airport)
RO|TSR|Timisoara Traian Vuia International Airport
CH|GVA|Geneva International Airport
CH|LUG|Agno (Lugano Airport)
CH|BRN|Bern Airport
CH|ZRH|Zurich Airport
CH|ACH|St. Gallen (Sankt Gallen Altenrhein Airport)
TR|ESB|Ankara (Esenboga International Airport)
TR|AYT|Antalya International Airport
TR|GZT|Gaziantep Oguzeli International Airport
TR|KFS|Kastamonu Airport
TR|KYA|Konya Airport
TR|MZH|Amasya Merzifon Airport
TR|VAS|Sivas Nuri Demirag Airport
TR|ONQ|Zonguldak Caycuma Airport
TR|MLX|Malatya Erhac Airport
TR|ASR|Kayseri Erkilet International Airport
TR|TJK|Tokat Airport
TR|DNZ|Denizli (Cardak Airport)
TR|NAV|Nevsehir Kapadokya Airport
TR|BZI|Balkesir Airport
TR|CKZ|Canakkale Airport
TR|ADB|Gaziemir (Adnan Menderes International Airport)
TR|YEI|Bursa Yenisehir Airport
TR|DLM|Dalaman International Airport
TR|TEQ|Tekirdag Corlu Airport
TR|AOE|Eskisehir (Hasan Polatkan Airport)
TR|KZR|Altntas (Zafer Airport)
TR|EZS|Elazg Airport
TR|OGU|Ordu-Giresun Airport
TR|DIY|Diyarbakr Airport
TR|ERC|Erzincan Airport
TR|ERZ|Erzurum International Airport
TR|KSY|Kars Airport
TR|TZX|Trabzon International Airport
TR|VAN|Van Ferit Melen Airport
TR|BAL|Batman Airport
TR|MSR|Mus Airport
TR|NOP|Sinop Airport
TR|KCM|Kahramanmaras Airport
TR|AJI|Agr Airport
TR|ADF|Adyaman Airport
TR|MQM|Mardin Airport
TR|GNY|Sanlurfa GAP Airport
TR|IGD|Igdr Airport
TR|BGG|Bingol Airport
TR|NKT|Srnak Serafettin Elci Airport
TR|YKO|Hakkari Yuksekova Airport
TR|HTY|Antakya (Hatay Airport)
TR|COV|Tarsus (Cukurova International Airport)
TR|ISE|Isparta (Suleyman Demirel International Airport)
TR|EDO|Edremit (Balkesir Koca Seyit Airport)
TR|BJV|Milas Bodrum International Airport
TR|GZP|Gazipasa-Alanya Airport
TR|SZF|Samsun-Carsamba Airport
TR|SAW|Pendik, Istanbul (Istanbul Sabiha Gokcen International Airport)
TR|IST|Istanbul Airport
TR|RZV|Rize-Artvin Airport
MD|RMO|Chisinau International Airport
MK|OHD|Ohrid St. Paul the Apostle Airport
MK|SKP|Ilinden (Skopje International Airport)
GI|GIB|Gibraltar Airport
RS|BEG|Belgrade Nikola Tesla Airport
RS|KVO|Kraljevo (Morava Airport)
RS|INI|Nis Constantine the Great Airport
ME|TGD|Podgorica Airport / Podgorica Golubovci Airbase
ME|TIV|Tivat Airport
CN|LZG|Nanchong (Langzhong) (Langzhong Gucheng Airport)
SK|BTS|Bratislava (M. R. Stefanik Airport)
SK|KSC|Kosice International Airport
SK|SLD|Sliac Airport
SK|TAT|Poprad-Tatry Airport
TC|GDT|Cockburn Town (JAGS McCartney International Airport)
TC|NCA|North Caicos Airport
TC|PLS|Providenciales International Airport
TC|XSC|South Caicos Airport
DO|BRX|Barahona (Maria Montez International Airport)
DO|AZS|Samana El Catey International Airport
DO|JBQ|La Isabela International Airport
DO|LRM|La Romana (Casa De Campo International Airport)
DO|PUJ|Punta Cana International Airport
DO|POP|Puerto Plata (Gregorio Luperon International Airport)
DO|SDQ|Santo Domingo (Las Americas International Airport)
DO|STI|Santiago (Cibao International Airport)
GT|GUA|Guatemala City (La Aurora International Airport)
GT|PBR|Puerto Barrios Airport
GT|RER|Retalhuleu Airport
GT|FRS|San Benito (Mundo Maya International Airport)
HN|LCE|La Ceiba (Goloson International Airport)
HN|SAP|San Pedro Sula (Ramon Villeda Morales International Airport)
HN|GJA|Guanaja (La Laguna Airport)
HN|RTB|Coxen Hole (Juan Manuel Galvez International Airport)
HN|XPL|Palmerola International Airport
HN|TGU|Tegucigalpa (Toncontin Airport)
JM|OCJ|Boscobel (Ian Fleming International Airport)
JM|KIN|Kingston (Norman Manley International Airport)
JM|MBJ|Montego Bay (Sangster International Airport)
JM|KTP|Tinson Pen Airport
MX|ACA|Acapulco (General Juan N. Alvarez International Airport)
MX|AGU|Aguascalientes International Airport
MX|HUX|Bahias de Huatulco International Airport
MX|CME|Ciudad del Carmen International Airport
MX|CUL|Culiacan (Bachigualato Federal International Airport)
MX|CTM|Chetumal International Airport
MX|CEN|Ciudad Obregon International Airport
MX|CPE|Campeche (Ingeniero Alberto Acuna Ongay International Airport)
MX|CJS|Ciudad Juarez (Abraham Gonzalez International Airport)
MX|CUU|Chihuahua (General Roberto Fierro Villalobos International Airport)
MX|CVM|Ciudad Victoria (General Pedro Jose Mendez International Airport)
MX|CZM|Cozumel International Airport
MX|DGO|Durango (General Guadalupe Victoria International Airport)
MX|TPQ|Tepic (Amado Nervo National Airport)
MX|GDL|Guadalajara International Airport
MX|GYM|Guaymas (General Jose Maria Yanez International Airport)
MX|HMO|Hermosillo (General Ignacio L. Pesqueira International Airport)
MX|CLQ|Colima (Licenciado Miguel de la Madrid International Airport)
MX|SLW|Saltillo (Plan de Guadalupe International Airport)
MX|IZT|General Antonio Cardenas Rodriguez National Airport / Ixtepec Air Base
MX|LMM|Los Mochis (Valle del Fuerte International Airport)
MX|BJX|Silao (Guanajuato International Airport)
MX|LAP|La Paz (Manuel Marquez de Leon International Airport)
MX|LTO|Loreto International Airport
MX|MAM|Matamoros (General Servando Canales International Airport)
MX|MID|Merida (Manuel Crescencio Rejon International Airport)
MX|MXL|Mexicali (General Rodolfo Sanchez Taboada International Airport)
MX|MLM|Morelia (General Francisco J. Mujica International Airport)
MX|MTT|Cosoleacaque (Minatitlan/Coatzacoalcos International Airport)
MX|MEX|Mexico City Benito Juarez International Airport
MX|MTY|Monterrey International Airport
MX|MZT|Mazatlan (General Rafael Buelna International Airport)
MX|NLD|Nuevo Laredo (Quetzalcoatl International Airport)
MX|OAX|Oaxaca (Xoxocotlan International Airport)
MX|PAZ|Poza Rica (El Tajin National Airport)
MX|PBC|Puebla (Hermanos Serdan International Airport)
MX|PDS|Piedras Negras International Airport
MX|UPN|Uruapan - Licenciado y General Ignacio Lopez Rayon International Airport
MX|PVR|Puerto Vallarta International Airport
MX|PXM|Puerto Escondido International Airport
MX|QRO|Queretaro Intercontinental Airport
MX|REX|Reynosa (General Lucio Blanco International Airport)
MX|SJD|San Jose del Cabo (Los Cabos International Airport)
MX|CSW|Cabo San Lucas International Airport
MX|NLU|Mexico City (Felipe Angeles International Airport)
MX|SLP|San Luis Potosi (Ponciano Arriaga International Airport)
MX|TRC|Torreon (Francisco Sarabia Tinoco International Airport)
MX|TGZ|Tuxtla Gutierrez (Angel Albino Corzo International Airport)
MX|TIJ|Tijuana (General Abelardo L. Rodriguez International Airport)
MX|TQO|Felipe Carrillo Puerto International Airport Tulum
MX|TAM|Ciudad Madero (General Francisco Javier Mina International Airport)
MX|TLC|Toluca (Adolfo Lopez Mateos International Airport)
MX|TAP|Tapachula International Airport
MX|CUN|Cancun International Airport
MX|VSA|Villahermosa (Carlos Rovirosa Perez International Airport)
MX|VER|Veracruz (General Heriberto Jara International Airport)
MX|ZCL|Zacatecas (General Leobardo C. Ruiz International Airport)
MX|ZIH|Ixtapa-Zihuatanejo International Airport
MX|ZLO|Manzanillo (Playa de Oro International Airport)
NI|BEF|Bluefields Airport
NI|MGA|Augusto C. Sandino (Managua) International Airport
NI|PUZ|Puerto Cabezas Airport
PA|BOC|Bocas del Toro "Isla Colon" International Airport
PA|CTD|Chitre (Alonso Valderrama Airport)
PA|CHX|Changuinola Captain Manuel Nino International Airport
PA|DAV|David (Enrique Malek International Airport)
PA|ONX|Colon (Enrique Adolfo Jimenez Airport)
PA|BLB|Panama City (Panama Pacifico International Airport)
PA|PAC|Albrook (Marcos A. Gelabert International Airport)
PA|PTY|Tocumen International Airport
CR|FON|La Fortuna Arenal Airport
CR|GLF|Golfito Airport
CR|LIR|Liberia (Daniel Oduber Quiros International Airport)
CR|LIO|Limon International Airport
CR|NOB|Nicoya (Nosara Airport)
CR|SJO|San Jose (Alajuela) (Juan Santamaria International Airport)
CR|PJM|Puerto Jimenez Airport
CR|SYQ|San Jose (Tobias Bolanos International Airport)
CR|XQP|Quepos Managua Airport
SV|SAL|San Salvador (San Luis Talpa) (El Salvador International Airport Saint Oscar Arnulfo Romero y Galdamez)
SV|ILS|San Salvador (Ilopango International Airport)
HT|CYA|Les Cayes (Antoine-Simon International Airport)
HT|CAP|Cap Haitien International Airport
HT|JEE|Carrefour Sanon (Jeremie Airport)
HT|PAP|Port-au-Prince (Toussaint Louverture International Airport)
CU|BCA|Baracoa (Gustavo Rizo Airport)
CU|BYM|Bayamo (Carlos Manuel de Cespedes Airport)
CU|CCC|Cayo Coco (Jardines Del Rey Airport)
CU|CFG|Cienfuegos (Jaime Gonzalez Airport)
CU|CYO|Cayo Largo del Sur (Vilo Acuna International Airport)
CU|CMW|Camaguey (Ignacio Agramonte International Airport)
CU|SCU|Santiago (Antonio Maceo International Airport)
CU|HAV|Havana (Jose Marti International Airport)
CU|HOG|Holguin (Frank Pais International Airport)
CU|MZO|Manzanillo (Sierra Maestra International Airport)
CU|GER|Nueva Gerona (Rafael Cabrera Airport)
CU|SNU|Santa Clara (Abel Santamaria International Airport)
CU|TND|Trinidad (Alberto Delgado Airport)
CU|VRA|Matanzas (Juan Gualberto Gomez International Airport)
CU|VTU|Las Tunas (Hermanos Ameijeiras Airport)
KY|CYB|West End (Charles Kirkconnell International Airport)
KY|GCM|George Town (Owen Roberts International Airport)
BS|ASD|Andros Town Airport
BS|TZN|Andros (Congo Town Airport)
BS|MHH|Marsh Harbour (Leonard M. Thompson International Airport)
BS|SAQ|Andros Island (San Andros Airport)
BS|AXP|Spring Point Airport
BS|TCB|Treasure Cay Airport
BS|CCZ|Chub Cay Airport
BS|BIM|South Bimini Airport
BS|ATC|Arthur's Town Airport
BS|TBI|Cat Island (New Bight Airport)
BS|CRI|Colonel Hill Airport
BS|GGT|Moss Town (Exuma International Airport)
BS|ELH|North Eleuthera Airport
BS|GHB|Governor's Harbour Airport
BS|RSD|Rock Sound International Airport
BS|FPO|Freeport (Grand Bahama International Airport)
BS|IGA|Matthew Town (Inagua Airport)
BS|LGI|Deadman's Cay Airport
BS|SML|Stella Maris Airport
BS|MYG|Abraham Bay Settlement (Mayaguana Airport)
BS|NAS|Nassau (Lynden Pindling International Airport)
BS|ZSA|San Salvador International Airport
BZ|BZE|Belize City (Philip S. W. Goldson International Airport)
BZ|PLJ|Placencia Airport
CK|RAR|Avarua (Rarotonga International Airport)
FJ|NAN|Nadi International Airport
FJ|SUV|Nausori International Airport
FJ|LBS|Labasa Airport
TO|TBU|Nuku'alofa (Fua'amotu International Airport)
TO|HPA|Lifuka Island Airport
TO|VAV|Vava'u Island (Vava'u International Airport)
NG|PHG|Port Harcourt City Airport / Port Harcourt Air Force Base
TV|FUN|Funafuti International Airport
KI|TRW|South Tarawa (Bonriki International Airport)
NU|IUE|Alofi (Niue International Airport)
CN|NLH|Ninglang Luguhu Airport
WF|WLS|Wallis Island (Hihifo Airport)
NP|PHH|Pokhara International Airport
WS|APW|Apia (Faleolo International Airport)
AS|PPG|Pago Pago International Airport
PF|PPT|Papeete (Fa'a'a International Airport)
PF|RUR|Rurutu Airport
PF|TUB|Tubuai Airport
PF|AAA|Anaa Airport
PF|FGU|Fangatau Airport
PF|TIH|Tuherahera (Tikehau Airport)
PF|FAV|Fakarava Airport
PF|XMH|Manihi Airport
PF|GMR|Totegegie Airport
PF|KKR|Raitahiti (Kaukura Airport)
PF|MKP|Makemo Airport
PF|TKP|Takapoto Airport
PF|AXR|Arutua Airport
PF|MVT|Mataiva Airport
PF|AHE|Ahe Atoll (Ahe Airport)
PF|TKX|Takaroa Airport
PF|NHV|Nuku Hiva Airport
PF|AUQ|Hiva Oa Island (Hiva Oa-Atuona Airport)
PF|BOB|Motu Mute (Bora Bora Airport)
PF|RGI|Rangiroa Airport
PF|HUH|Huahine-Fare Airport
PF|MOZ|Moorea-Maiao (Moorea Temae Airport)
PF|HOI|Otepa (Hao Airport)
PF|MAU|Maupiti Airport
PF|RFP|Uturoa (Raiatea Airport)
VU|SON|Luganville (Santo Pekoa International Airport)
VU|VLI|Port Vila (Bauerfield International Airport)
VU|TAH|Tanna Island (Whitegrass Airport)
NC|TGJ|Tiga Airport
NC|KNQ|Kone Airport
NC|ILP|Ile des Pins Airport
NC|LIF|Lifou Airport
NC|GEA|Noumea Magenta Airport
NC|MEE|Mare Airport
NC|TOU|Touho Airport
NC|UVE|Ouvea Airport
NC|NOU|Noumea (La Tontouta) (La Tontouta International Airport)
NZ|AKL|Auckland International Airport
NZ|TUO|Taupo Airport
NZ|CHC|Christchurch International Airport
NZ|CHT|Te One (Inia William Tuuta Memorial Airport)
NZ|DUD|Dunedin International Airport
NZ|GIS|Gisborne Airport
NZ|HKK|Hokitika Airfield
NZ|HLZ|Hamilton International Airport
NZ|KKE|Kerikeri Airport
NZ|KAT|Awanui (Kaitaia Airport)
NZ|NPL|New Plymouth Airport
NZ|NPE|Napier (Hawke's Bay Airport)
NZ|NSN|Nelson Airport
NZ|IVC|Invercargill Airport
NZ|PMR|Palmerston North Airport
NZ|ZQN|Queenstown Airport
NZ|ROT|Rotorua Regional Airport
NZ|TRG|Tauranga Airport
NZ|TIU|Timaru Airport
NZ|BHE|Blenheim (Woodbourne Airport)
NZ|WKA|Wanaka Airport
NZ|WHK|Whakatane Airport
NZ|WLG|Wellington International Airport
NZ|WRE|Whangarei Airport
NZ|WSZ|Westport Airport
NZ|WAG|Wanganui Airport
AF|HEA|Guzara (Herat - Khwaja Abdullah Ansari International Airport)
AF|KBL|Kabul International Airport
AF|KDH|Kandahar (Ahmad Shah Baba International Airport)
AF|KHT|Khost International Airport
AF|MZR|Mazar-i-Sharif International Airport
BH|BAH|Manama (Bahrain International Airport)
GQ|OCS|Corisco Island (Corisco International Airport)
SA|AHB|Abha International Airport
SA|HOF|Hofuf (Al-Ahsa International Airport)
SA|ULH|Al-Ula International Airport
SA|ABT|Al-Baha (King Saud Bin Abdulaziz (Al Baha) Airport)
SA|BHH|Bisha Airport
SA|DMM|Ad Dammam (King Fahd International Airport)
SA|DWD|Dawadmi Domestic Airport
SA|GIZ|Jizan Regional Airport / King Abdullah bin Abdulaziz Airport
SA|ELQ|Qassim (Prince Naif bin Abdulaziz International Airport)
SA|URY|Gurayat Domestic Airport
SA|HAS|Hail International Airport
SA|JED|Jeddah (King Abdulaziz International Airport)
SA|KMC|King Khaled Military City Airport
SA|MED|Medina (Prince Mohammad Bin Abdulaziz Airport)
SA|EAM|Najran Domestic Airport
SA|NUM|Sharma (Neom Bay Airport)
SA|AQI|Qaisumah-Hafar Al-Batin International Airport
SA|RAH|Rafha Domestic Airport
SA|RUH|Riyadh (King Khalid International Airport)
SA|RAE|Arar Domestic Airport
SA|SHW|Sharurah Domestic Airport
SA|AJF|Al-Jawf International Airport
SA|TUU|Tabuk (Prince Sultan bin Abdulaziz International Airport)
SA|TIF|Taif International Airport
SA|TUI|Turaif Domestic Airport
SA|WAE|Wadi Al Dawasir Domestic Airport
SA|EJH|Al Wajh Domestic Airport
SA|YNB|Yanbu (Prince Abdulmohsen Bin Abdulaziz International Airport)
IR|ABD|Abadan Ayatollah Jami International Airport
IR|DEF|Dezful Airport
IR|GCH|Gachsaran Airport
IR|MRX|Mahshahr Airport
IR|AWZ|Ahvaz (Qasem Soleimani International Airport)
IR|AEU|Abu Musa Island Airport
IR|BUZ|Bushehr Airport
IR|KIH|Kish Island (Kish International Airport)
IR|BDH|Bandar Lengeh International Airport
IR|PGU|Khiyaroo (Persian Gulf International Airport)
IR|KHK|Khark Airport
IR|KSH|Kermanshah (Shahid Ashrafi Esfahani Airport)
IR|KHD|Khoram Abad Airport
IR|SDG|Sanandaj Airport
IR|KKS|Kashan Airport
IR|IFN|Isfahan Shahid Beheshti International Airport
IR|RAS|Rasht (Sardar-e-Jangal Airport)
IR|HDM|Hamadan Airport
IR|IKA|Tehran (Imam Khomeini International Airport)
IR|THR|Tehran (Mehrabad International Airport)
IR|PYK|Karaj (Payam International Airport)
IR|BND|Bandar Abbas International Airport
IR|KER|Kerman (Ayatollah Hashemi Rafsanjani International Airport)
IR|BXR|Bam Airport
IR|GSM|Qeshm(Dayrestan) (Qeshm International Airport)
IR|RJN|Rafsanjan Airport
IR|XBJ|Birjand International Airport
IR|MHD|Mashhad International Airport
IR|BJB|Bojnord Airport
IR|AFZ|Sabzevar National Airport
IR|NSH|Nowshahr Airport
IR|RZR|Ramsar Airport
IR|SRY|Sari Dasht-e Naz International Airport
IR|LRR|Lar Airport
IR|LFM|Lamerd Airport
IR|SYZ|Shiraz Shahid Dastghaib International Airport
IR|ADU|Ardabil Airport
IR|OMH|Urmia Airport
IR|TBZ|Tabriz International Airport
IR|AZD|Yazd (Shahid Sadooghi Airport)
IR|ZBR|Chabahar Konarak International Airport
IR|ZAH|Zahedan International Airport
JO|AMM|Amman (Queen Alia International Airport)
JO|ADJ|Marka International (Amman Civil) Airport
JO|AQJ|Aqaba (King Hussein International Airport)
KW|KWI|Kuwait City (Kuwait International Airport)
LB|BEY|Beirut Rafic Hariri International Airport
OM|DQM|Duqm International Airport
AE|AUH|Abu Dhabi (Zayed International Airport)
AE|AAN|Al Ain International Airport
AE|DXB|Dubai International Airport
AE|DWC|Dubai(Jebel Ali) (Al Maktoum International Airport)
AE|FJR|Fujairah International Airport
AE|RKT|Ras Al Khaimah International Airport
AE|SHJ|Sharjah International Airport
OM|KHS|Khasab Airport
OM|MCT|Muscat/Seeb (Muscat International Airport)
OM|SLL|Salalah International Airport
OM|OHS|Suhar International Airport
PK|BHV|Bahawalpur Airport
PK|CJL|Chitral Airport
PK|DEA|Dera Ghazi Khan Airport
PK|LYP|Faisalabad International Airport
PK|GWD|Gurandani (New Gwadar International Airport)
PK|GIL|Gilgit Airport
PK|ISB|Attock (Islamabad International Airport)
PK|KHI|Karachi (Jinnah International Airport)
PK|LHE|Lahore (Allama Iqbal International Airport)
PK|MUX|Multan International Airport
PK|WNS|Nawabashah (Shaheed Benazirabad Airport)
PK|PEW|Peshawar (Bacha Khan International Airport)
PK|UET|Quetta International Airport
PK|RYK|Rahim Yar Khan (Shaikh Zaid Airport)
PK|KDU|Skardu International Airport
PK|SKZ|Begum Nusrat Bhutto International Airport Sukkur
PK|SKT|Sialkot International Airport
PK|TUK|Turbat International Airport
PK|PZH|Fort Sandeman (Zhob Airport)
IQ|BGW|Baghdad International Airport / New Al Muthana Air Base
IQ|EBL|Arbil (Erbil International Airport)
IQ|KIK|Kirkuk International Airport
IQ|BSR|Basra International Airport
IQ|NJF|Al Najaf International Airport
IQ|ISU|Sulaymaniyah (Jalal Talabani International Airport)
SY|ALP|Aleppo International Airport
SY|DAM|Damascus International Airport
SY|KAC|Qamishli International Airport
QA|DOH|Doha (Hamad International Airport)
YE|ADE|Aden International Airport
YE|AAY|Al Ghaydah International Airport
YE|RIY|Mukalla(Riyan) (Riyan International Airport)
YE|SAH|Sanaa International Airport
YE|SCT|Mori (Socotra Airport)
YE|GXF|Seiyun Hadhramaut International Airport
YE|TAI|Taiz International Airport
US|BTI|Barter Island Long Range Radar Station Airport
US|BET|Bethel Airport
US|BRW|Utqiagvik (Wiley Post Will Rogers Memorial Airport)
US|CDB|Cold Bay Airport
US|CDV|Cordova (Merle K (Mudhole) Smith Airport)
US|DRG|Deering Airport
US|ADK|Adak Airport
US|DLG|Dillingham Airport
US|ADQ|Kodiak Airport
US|DUT|Unalaska (Tom Madsen (Dutch Harbor) Airport)
US|EMK|Emmonak Airport
US|ENA|Kenai Municipal Airport
US|FAI|Fairbanks International Airport
US|ABL|Ambler Airport
US|GAL|Galena (Edward G. Pitka Sr Airport)
US|GKN|Gulkana Airport
US|GAM|Gambell Airport
US|GST|Gustavus Airport
US|HCR|Holy Cross Airport
US|HSL|Huslia Airport
US|HNS|Haines Airport
US|HOM|Homer Airport
US|EGX|Egegik Airport
US|IAN|Kiana (Bob Baker Memorial Airport)
US|ILI|Iliamna Airport
US|UTO|Utopia Creek (Indian Mountain LRRS Airport)
US|JNU|Juneau International Airport
US|AKN|King Salmon Airport
US|AKP|Anaktuvuk Pass Airport
US|KTN|Ketchikan International Airport
US|KLW|Klawock Airport
US|LUR|Cape Lisburne LRRS Airport
US|MCG|McGrath Airport
US|MRI|Anchorage (Merrill Field)
US|MYU|Mekoryuk Airport
US|ANC|Ted Stevens Anchorage International Airport
US|ANI|Aniak Airport
US|ANV|Anvik Airport
US|OME|Nome Airport
US|ORT|Northway Airport
US|OTZ|Kotzebue (Ralph Wien Memorial Airport)
US|STG|St George Airport
US|PSG|Petersburg James A Johnson Airport
US|PTH|Port Heiden Airport
US|PTU|Platinum Airport
US|NUI|Nuiqsut Airport
US|ARC|Arctic Village Airport
US|RBY|Ruby Airport
US|SVA|Savoonga Airport
US|SCC|Deadhorse Airport
US|SDP|Sand Point Airport
US|SIT|Sitka Rocky Gutierrez Airport
US|SNP|St Paul Island Airport
US|ATK|Atqasuk Edward Burnell Sr Memorial Airport
US|UNK|Unalakleet Airport
US|VDZ|Valdez Pioneer Field
US|WRG|Wrangell Airport
US|AIN|Wainwright Airport
US|YAK|Yakutat Airport
US|FYU|Fort Yukon Airport
MP|ROP|Rota Island (Rota International Airport)
MP|SPN|I Fadang, Saipan (Saipan International Airport)
GU|GUM|Hagatna (Antonio B. Won Pat International Airport)
MP|TIQ|Tinian Island (Francisco Manglona Borja / Tinian International Airport)
US|HNM|Hana Airport
US|JHM|Lahaina (Kapalua Airport)
US|KOA|Kailua-Kona (Ellison Onizuka Kona International Airport at Keahole)
US|LIH|Lihue, Kauai (Lihue Airport)
US|MKK|Kaunakakai (Molokai Airport)
US|MUE|Waimea (Kamuela) (Waimea Kohala Airport)
US|HNL|Honolulu, Oahu (Daniel K. Inouye International Airport)
US|LNY|Lanai City (Lanai Airport)
US|OGG|Kahului International Airport
US|ITO|Hilo International Airport
MH|MAJ|Majuro Atoll (Marshall Islands International Airport)
MH|KWA|Kwajalein (Bucholz Army Air Field)
KI|CXI|Kiritimati (Cassidy International Airport)
US|PIZ|Point Lay LRRS Airport
FM|TKK|Weno Island (Chuuk International Airport)
FM|PNI|Pohnpei Island (Pohnpei International Airport)
PW|ROR|Babelthuap Island (Roman Tmetuchl International Airport)
FM|KSA|Okat (Kosrae International Airport)
FM|YAP|Yap Island (Yap International Airport)
UM|AWK|Wake Island Airfield
TW|KNH|Shang-I (Kinmen Airport)
TW|LZN|Matsu (Nangan) (Matsu Nangan Airport)
TW|TTT|Taitung City (Taitung Airport)
TW|KHH|Kaohsiung (Xiaogang) (Kaohsiung International Airport)
TW|CYI|Shuishang (Chiayi Airport)
TW|KYD|Orchid Island (Lanyu Airport)
TW|RMQ|Taichung (Qingshui) (Taichung International Airport / Ching Chuang Kang Air Base)
TW|MFK|Matsu (Beigan) (Matsu Beigan Airport)
TW|TNN|Tainan (Rende) (Tainan International Airport / Tainan Air Base)
TW|MZG|Huxi (Penghu Magong Airport)
TW|TSA|Taipei (Songshan) (Taipei Songshan International Airport)
TW|TPE|Taiwan Taoyuan International Airport
TW|HUN|Hualien City (Hualien Chiashan Airport)
JP|NRT|Narita International Airport
JP|MMJ|Shinshu-Matsumoto Airport
JP|IBR|Omitama (Ibaraki Airport)
JP|KIX|Osaka (Kansai International Airport)
JP|SHM|Nanki Shirahama Airport
JP|UKB|Kobe Airport
JP|TJH|Toyooka (Konotori Tajima Airport)
JP|OBO|Tokachi-Obihiro Airport
JP|CTS|Sapporo (New Chitose Airport)
JP|HKD|Hakodate Airport
JP|KUH|Kushiro Airport
JP|MMB|Ozora (Memanbetsu Airport)
JP|SHB|Nakashibetsu Airport
JP|OKD|Sapporo Okadama Airport
JP|WKJ|Wakkanai Airport
JP|AXJ|Amakusa Airport
JP|IKI|Iki Airport
JP|UBJ|Yamaguchi Ube Airport
JP|TSJ|Tsushima Airport
JP|MBE|Monbetsu Airport
JP|AKJ|Higashikagura (Asahikawa Airport)
JP|OIR|Okushiri Island (Okushiri Airport)
JP|RIS|Rishiri Airport
JP|KUM|Yakushima Airport
JP|FUJ|Goto (Fukue Airport)
JP|FUK|Fukuoka Airport
JP|TNE|New Tanegashima Airport
JP|KOJ|Kagoshima Airport
JP|KMI|Miyazaki Airport
JP|OIT|Oita Airport
JP|KKJ|Kitakyushu Airport
JP|HSG|Kyushu Saga International Airport
JP|KMJ|Kumamoto Airport
JP|NGS|Nagasaki Airport
JP|NGO|Tokoname (Chubu Centrair International Airport)
JP|ASJ|Amami Airport
JP|OKE|Wadomari (Okinoerabu Airport)
JP|KKX|Kikai Airport
JP|TKN|Amagi (Tokunoshima Airport)
JP|NKM|Nagoya Airport / JASDF Komaki Air Base
JP|KMQ|Kanazawa (Komatsu Airport / JASDF Komatsu Air Base)
JP|OKI|Okinoshima (Oki Global Geopark Airport)
JP|FSZ|Makinohara / Shimada (Mount Fuji Shizuoka Airport)
JP|TOY|Toyama Kitokito Airport
JP|NTQ|Wajima (Noto Satoyama Airport)
JP|HIJ|Hiroshima Airport
JP|OKJ|Okayama Momotaro Airport
JP|IZO|Izumo Enmusubi Airport
JP|YGJ|Yonago Kitaro Airport / JASDF Miho Air Base
JP|IWK|Iwakuni Kintaikyo Airport
JP|KCZ|Nankoku (Kochi Ryoma Airport)
JP|MYJ|Matsuyama Airport
JP|ITM|Osaka Itami International Airport
JP|TTJ|Tottori Sand Dunes Conan Airport
JP|TKS|Tokushima Awaodori Airport / JMSDF Tokushima Air Base
JP|TAK|Takamatsu Airport
JP|IWJ|Masuda (Iwami Airport)
JP|AOJ|Aomori Airport
JP|GAJ|Higashine (Yamagata Airport)
JP|SDS|Sado Airport
JP|FKS|Sukagawa (Fukushima Airport)
JP|HNA|Iwate Hanamaki Airport
JP|AXT|Akita Airport
JP|MSJ|Misawa Airport / Misawa Air Base
JP|KIJ|Niigata Airport
JP|ONJ|Kitaakita (Odate Noshiro Airport)
JP|SDJ|Natori (Sendai Airport)
JP|SYO|Shonai Airport
JP|HAC|Hachijojima Airport
JP|OIM|Izu Oshima (Oshima Airport)
JP|MYE|Miyakejima Airport
JP|HND|Tokyo Haneda International Airport
KR|MWX|Muan (Piseo-ri) (Muan International Airport)
KR|KWJ|Gwangju Airport
KR|KUV|Gunsan Airport / Gunsan Air Base
KR|RSU|Yeosu Airport
KR|WJU|Wonju Airport / Hoengseong Air Base (K-38/K-46)
KR|YNY|Gonghang-ro (Yangyang International Airport)
KR|CJU|Jeju City (Jeju International Airport)
KR|PUS|Busan (Gimhae International Airport)
KR|HIN|Sacheon Airport / Sacheon Air Base
KR|USN|Ulsan Airport
KR|ICN|Seoul (Incheon International Airport)
KR|GMP|Seoul Gimpo International Airport
KR|KPO|Pohang Airport (G-815/K-3)
KR|TAE|Daegu International Airport
KR|CJJ|Cheongju International Airport
JP|OKA|Naha International Airport
JP|ISG|New Ishigaki Airport
JP|UEO|Kumejima Airport
JP|MMD|Minamidaito Airport
JP|MMY|Miyakojima (Miyako Airport)
JP|KTD|Kitadaitojima (Kitadaito Airport)
JP|SHI|Miyakojima (Shimojishima Airport)
JP|TRA|Tarama Airport
JP|RNJ|Yoron Airport
JP|OGN|Yonaguni Airport
PH|SFS|Olongapo (Subic Bay International Airport / Naval Air Station Cubi Point)
PH|CRK|Mabalacat (Clark International Airport / Clark Air Base)
PH|LAO|Laoag City (Laoag International Airport)
PH|DRP|Legazpi (Bicol International Airport)
PH|MNL|Manila (Pasay) (Ninoy Aquino International Airport)
PH|CBO|Datu Odin Sinsuat (Cotabato (Awang) Airport)
PH|DVO|Davao (Francisco Bangoy International Airport)
PH|BXU|Butuan (Bancasi Airport)
PH|DPL|Dipolog Airport
PH|CGM|Mambajao (Camiguin Airport)
PH|JOL|Jolo Airport
PH|TWT|Bongao (Sanga Sanga Airport)
PH|OZC|Ozamiz (Labo Airport)
PH|PAG|Pagadian Airport
PH|GES|General Santos International Airport
PH|SUG|Surigao City (Surigao Airport)
PH|CGY|Laguindingan International Airport
PH|ZAM|Zamboanga International Airport
PH|TAG|Bohol-Panglao International Airport
PH|SJI|San Jose Airport
PH|WNP|Naga Airport
PH|BSO|Basco Airport
PH|TUG|Tuguegarao City (Tuguegarao Airport)
PH|VRC|Virac Airport
PH|CYZ|Cauayan City (Cauayan Airport)
PH|TAC|Tacloban City (Daniel Z. Romualdez Airport)
PH|BCD|Bacolod City (Bacolod-Silay International Airport)
PH|CYP|Calbayog City (Calbayog Airport)
PH|DGT|Dumaguete City (Sibulan Airport)
PH|MPH|Caticlan (Godofredo P. Ramos Airport)
PH|CRM|Catarman National Airport
PH|ILO|Cabatuan (Iloilo International Airport)
PH|MBT|Masbate (Moises R. Espinosa Airport)
PH|KLO|Kalibo International Airport
PH|CEB|Cebu City/Lapu-Lapu City (Mactan Cebu International Airport)
PH|PPS|Puerto Princesa International Airport / PAF Antonio Bautista Air Base
PH|RXS|Roxas City (Roxas Airport)
PH|TBH|Tablas Island (Tugdan Airport)
PH|USU|Coron (Francisco B. Reyes (Busuanga) Airport)
SA|RSI|Hanak (Red Sea International Airport)
AR|PRA|Parana (General Urquiza Airport)
AR|ROS|Rosario Islas Malvinas International Airport
AR|SFN|Santa Fe (Sauce Viejo Airport)
AR|AEP|Buenos Aires (Aeroparque Jorge Newbery)
AR|COR|Cordoba (Ingeniero Aeronautico Ambrosio L.V. Taravella International Airport)
AR|EZE|Buenos Aires (Ezeiza) (Ezeiza International Airport - Ministro Pistarini)
AR|MDZ|Mendoza (Governor Francisco Gabrielli International Airport)
AR|AFA|San Rafael (Suboficial Ay Santiago Germano Airport)
AR|CTC|Catamarca (Coronel Felipe Varela International Airport)
AR|SDE|Santiago del Estero (Vicecomodoro Angel D. La Paz Aragones Airport)
AR|IRJ|La Rioja (Capitan V A Almonacid Airport)
AR|RHD|Termas de Rio Hondo international Airport
AR|TUC|San Miguel de Tucuman (Teniente Benjamin Matienzo International Airport)
AR|UAQ|San Juan (Domingo Faustino Sarmiento Airport)
AR|LUQ|San Luis (Brigadier Mayor D Cesar Raul Ojeda Airport)
AR|CNQ|Corrientes Airport
AR|RES|Resistencia International Airport
AR|FMA|Formosa National Airport
AR|IGR|Puerto Iguazu (Cataratas Del Iguazu International Airport)
AR|PSS|Posadas (Libertador Gral D Jose De San Martin Airport)
AR|SLA|Salta (Martin Miguel de Guemes International Airport)
AR|JUJ|San Salvador de Jujuy (Gobernador Horacio Guzman International Airport)
AR|CRD|Comodoro Rivadavia (General Enrique Mosconi International Airport)
AR|EQS|Esquel Brigadier Antonio Parodi International Airport
AR|LHS|Las Heras Airport
AR|REL|Rawson (Almirante Marco Andres Zar Airport)
AR|VDM|Viedma / Carmen de Patagones (Gobernador Castello Airport)
AR|PMY|Puerto Madryn (El Tehuelche Airport)
AR|FTE|El Calafate - Commander Armando Tola International Airport
AR|PUD|Puerto Deseado Airport
AR|RGA|Rio Grande (Gobernador Ramon Trejo Noel International Airport)
AR|RGL|Rio Gallegos (Piloto Civil Norberto Fernandez International Airport)
AR|USH|Ushuaia - Malvinas Argentinas International Airport
AR|PMQ|Perito Moreno Jalil Hamer Airport
AR|BHI|Bahia Blanca (Comandante Espora Airport)
AR|SST|Santa Teresita Airport
AR|MDQ|Mar del Plata (Astor Piazzola International Airport)
AR|NQN|Neuquen (Presidente Peron International Airport)
AR|NEC|Necochea Airport
AR|RSA|Santa Rosa Airport
AR|BRC|San Carlos de Bariloche (Teniente Luis Candelaria International Airport)
AR|CPC|Chapelco/San Martin de los Andes (Aviador C. Campos Airport)
BR|JTC|Bauru/Arealva-Moussa Nakhal Tobias State Airport
BR|AQA|Araraquara Airport
BR|AJU|Aracaju - Santa Maria Airport
BR|AFL|Alta Floresta (Piloto Osvaldo Marques Dias Airport)
BR|ARU|Aracatuba Airport
BR|AAX|Araxa (Romeu Zema Airport)
BR|BEL|Belem (Val de Cans/Julio Cezar Ribeiro International Airport)
BR|BSB|Brasilia (Presidente Juscelino Kubitschek International Airport)
BR|BVB|Boa Vista (Atlas Brasil Cantanhede International Airport)
BR|CAC|Cascavel (Coronel Adalberto Mendes da Silva Airport)
BR|CNF|Belo Horizonte (Tancredo Neves International Airport)
BR|CGR|Campo Grande Airport
BR|XAP|Chapeco (Serafin Enoss Bertaso Airport)
BR|CKS|Parauapebas (Carajas Airport)
BR|CAW|Campos dos Goytacazes (Bartolomeu Lisandro Airport)
BR|CMG|Corumba International Airport
BR|CWB|Curitiba-Afonso Pena International Airport
BR|CXJ|Caxias do Sul (Hugo Cantergiani Regional Airport)
BR|CGB|Cuiaba (Varzea Grande-Marechal Rondon International Airport)
BR|CZS|Cruzeiro do Sul Airport
BR|PPB|Presidente Prudente Airport
BR|MAO|Manaus (Eduardo Gomes International Airport)
BR|IGU|Foz do Iguacu (Cataratas International Airport)
BR|FLN|Florianopolis (Hercilio Luz International Airport)
BR|FEN|Fernando de Noronha Airport
BR|FOR|Fortaleza (Pinto Martins International Airport)
BR|GIG|Rio de Janeiro Galeao - Tom Jobim International Airport
BR|GYN|Goiania (Santa Genoveva International Airport)
BR|GRU|Sao Paulo/Guarulhos-Governor Andre Franco Montoro International Airport
BR|GVR|Governador Valadares (Coronel Altino Machado Airport)
BR|ATM|Altamira Interstate Airport
BR|ITB|Itaituba Airport
BR|IOS|Ilheus (Bahia - Jorge Amado Airport)
BR|IPN|Ipatinga (Usiminas Airport)
BR|IMP|Imperatriz (Prefeito Renato Moreira Airport)
BR|JJD|Cruz (Comandante Ariston Pessoa Airport)
BR|JDF|Juiz de Fora (Francisco de Assis Airport)
BR|JPA|Joao Pessoa (Presidente Castro Pinto International Airport)
BR|JOI|Joinville (Lauro Carneiro de Loyola Airport)
BR|CPV|Campina Grande (Presidente Joao Suassuna Airport)
BR|VCP|Campinas (Viracopos International Airport)
BR|LAJ|Lages Airport
BR|LDB|Londrina (Governor Jose Richa Airport)
BR|MAB|Maraba (Joao Correa da Rocha Airport)
BR|MGF|Regional de Maringa - Silvio Name Junior Airport
BR|MOC|Montes Claros (Mario Ribeiro Airport)
BR|MII|Frank Miloye Milenkowichi-Marilia State Airport
BR|MCZ|Maceio (Zumbi dos Palmares International Airport)
BR|MCP|Macapa - Alberto Alcolumbre International Airport
BR|MVF|Mossoro (Dix-Sept Rosado Airport)
BR|MNX|Manicore Airport
BR|NVT|Navegantes (Ministro Victor Konder International Airport)
BR|GEL|Santo Angelo Airport
BR|POA|Porto Alegre-Salgado Filho International Airport
BR|PHB|Parnaiba - Prefeito Doutor Joao Silva Filho International Airport
BR|PFB|Passo Fundo (Lauro Kurtz Airport)
BR|PGZ|Ponta Grossa Airport - Comandante Antonio Amilton Beraldo
BR|PMW|Palmas (Brigadeiro Lysias Rodrigues Airport)
BR|PET|Pelotas (Joao Simoes Lopes Neto International Airport)
BR|PNZ|Petrolina (Senador Nilo Coelho Airport)
BR|PMG|Ponta Pora Airport
BR|BPS|Porto Seguro International Airport
BR|PVH|Porto Velho (Governador Jorge Teixeira de Oliveira International Airport)
BR|RBR|Rio Branco-Placido de Castro International Airport
BR|ROO|Rondonopolis (Maestro Marinho Franco Airport)
BR|REC|Recife/Guararapes - Gilberto Freyre International Airport
BR|SDU|Rio de Janeiro (Santos Dumont Airport)
BR|RAO|Ribeirao Preto (Leite Lopes Airport)
BR|NAT|Natal (Rio Grande do Norte/Sao Goncalo do Amarante-Governador Aluizio Alves International Airport)
BR|SJK|Sao Jose Dos Campos (Professor Urbano Ernesto Stumpf Airport)
BR|SLZ|Sao Luis (Marechal Cunha Machado International Airport)
BR|RIA|Santa Maria Airport
BR|STM|Santarem - Maestro Wilson Fonseca International Airport
BR|CGH|Sao Paulo (Congonhas-Deputado Freitas Nobre Airport)
BR|SJP|Sao Jose do Rio Preto (Prof. Eribelto Manoel Reino State Airport)
BR|SSA|Salvador (Deputado Luiz Eduardo Magalhaes International Airport)
BR|TMT|Oriximina (Trombetas Airport)
BR|THE|Teresina (Senador Petronio Portela Airport)
BR|TFF|Tefe Airport
BR|TBT|Tabatinga International Airport
BR|TUR|Tucurui Airport
BR|SJL|Sao Gabriel da Cachoeira Airport
BR|PAV|Paulo Afonso Airport
BR|URG|Uruguaiana (Rubem Berta Airport)
BR|UDI|Uberlandia (Ten. Cel. Aviador Cesar Bombonato Airport)
BR|UBA|Uberaba (Mario de Almeida Franco Airport)
BR|BVH|Vilhena (Brigadeiro Camarao Airport)
BR|VIX|Vitoria (Eurico de Aguiar Salles International Airport)
BR|IZA|Juiz de Fora (Presidente Itamar Franco Airport)
CL|ARI|Arica (Chacalluta International Airport)
CL|CPO|Copiapo (Desierto de Atacama Airport)
CL|BBA|Balmaceda Airport
CL|CJC|Calama (El Loa Airport)
CL|PUQ|Punta Arenas (President Carlos Ibanez International Airport)
CL|IQQ|Iquique (Diego Aracena International Airport)
CL|SCL|Santiago (Comodoro Arturo Merino Benitez International Airport)
CL|ESR|El Salvador (Ricardo Garcia Posada Airport)
CL|ANF|Antofagasta (Andres Sabella Galvez International Airport)
CL|CCP|Concepcion (Carriel Sur International Airport)
CL|IPC|Isla De Pascua (Mataveri International Airport)
CL|ZOS|Osorno (Canal Bajo Carlos Hott Siebert Airport)
CL|PNT|Puerto Natales (Lieutenant Julio Gallardo Airport)
CL|ZCO|Temuco (La Araucania International Airport)
CL|LSC|La Serena-Coquimbo (La Florida Airport)
CL|PMC|Puerto Montt (El Tepual International Airport)
CL|ZAL|Valdivia (Pichoy Airport)
EC|OCC|Coca (Francisco De Orellana Airport)
EC|CUE|Cuenca (Mariscal Lamar Airport)
EC|GPS|Isla Baltra (Seymour Galapagos Ecological Airport)
EC|GYE|Guayaquil (Jose Joaquin de Olmedo International Airport)
EC|LTX|Latacunga (Cotopaxi International Airport)
EC|XMS|Macas (Coronel E Carvajal Airport)
EC|MEC|Manta (Eloy Alfaro International Airport)
EC|UIO|Quito (Mariscal Sucre International Airport)
EC|ETR|Santa Rosa - Artillery Colonel Victor Larrea International Airport
EC|SNC|Salinas/La Libertad (General Ulpiano Paez International Airport)
EC|ESM|Tachina (Carlos Concha Torres International Airport)
EC|TUA|Tulcan (Lieutenant Colonel Luis A. Mantilla International Airport)
PY|ASU|Asuncion (Silvio Pettirossi International Airport)
PY|ENO|Encarnacion (Teniente Ramon A. Ayub Gonzalez International Airport)
PY|AGT|Ciudad del Este (Guarani International Airport)
CO|AXM|Armenia (El Eden Airport)
CO|PUU|Puerto Asis (Tres De Mayo Airport)
CO|BGA|Bucaramanga (Palonegro Airport)
CO|BOG|Bogota (El Dorado International Airport)
CO|BAQ|Barranquilla (Ernesto Cortissoz International Airport)
CO|BSC|Bahia Solano (Jose Celestino Mutis Airport)
CO|BUN|Buenaventura (Gerardo Tobar Lopez Airport)
CO|CUC|Cucuta (Camilo Daza International Airport)
CO|CTG|Cartagena (Rafael Nunez International Airport)
CO|CLO|Cali (Alfonso Bonilla Aragon International Airport)
CO|TCO|Tumaco (La Florida Airport)
CO|CZU|Corozal (Las Brujas Airport)
CO|EJA|Barrancabermeja (Yariguies Airport)
CO|FLA|Florencia (Gustavo Artunduaga Paredes Airport)
CO|GPI|Guapi Airport
CO|IBE|Ibague (Perales Airport)
CO|IPI|Ipiales (San Luis Airport)
CO|APO|Carepa (Antonio Roldan Betancur Airport)
CO|LET|Leticia (Alfredo Vasquez Cobo International Airport)
CO|EOH|Medellin (Enrique Olaya Herrera Airport)
CO|MTR|Monteria (Los Garzones Airport)
CO|MVP|Mitu (Fabio Alberto Leon Bentley Airport)
CO|MZL|Manizales (La Nubia Airport)
CO|NVA|Neiva (Benito Salas Airport)
CO|PCR|Puerto Carreno (German Olano Airport)
CO|PDA|Puerto Inirida (Obando Cesar Gaviria Trujillo Airport)
CO|PEI|Pereira (Matecana International Airport)
CO|PPN|Popayan (Guillermo Leon Valencia Airport)
CO|PSO|Chachagui (Antonio Narino Airport)
CO|PVA|Providencia (El Embrujo Airport)
CO|MDE|Medellin (Jose Maria Cordova International Airport)
CO|RCH|Riohacha (Almirante Padilla Airport)
CO|SJE|San Jose Del Guaviare (Jorge E. Gonzalez Torres Airport)
CO|SMR|Santa Marta (Simon Bolivar International Airport)
CO|ADZ|San Andres (Gustavo Rojas Pinilla International Airport)
CO|SVI|San Vicente Del Caguan (Eduardo Falla Solano Airport)
CO|TME|Tame (Gustavo Vargas Airport)
CO|AUC|Arauca (Santiago Perez Airport)
CO|UIB|Quibdo (El Carano Airport)
CO|VUP|Valledupar (Alfonso Lopez Pumarejo Airport)
CO|VVC|Villavicencio (Vanguardia Airport)
CO|EYP|El Alcaravan - Yopal Airport
BO|SRE|Sucre (Alcantari International Airport)
BO|CBB|Cochabamba (Jorge Wilsterman International Airport)
BO|CIJ|Cobija (Capitan Anibal Arab Airport)
BO|SRZ|Santa Cruz (El Trompillo Airport)
BO|GYA|Guayaramerin Airport
BO|LPB|La Paz / El Alto (El Alto International Airport)
BO|ORU|Oruro (Juan Mendoza International Airport)
BO|PSZ|Puerto Suarez (Capitan Av. Salvador Ogaya G. airport)
BO|RIB|Riberalta (Capitan Av. Selin Zeitun Lopez Airport)
BO|TJA|Tarija (Capitan Oriel Lea Plaza Airport)
BO|TDD|Trinidad (Teniente Av. Jorge Henrich Arauz Airport)
BO|UYU|Quijarro (Joya Andina International Airport)
BO|VVI|Santa Cruz (Viru Viru International Airport)
SR|PBM|Paramaribo (Johan Adolf Pengel International Airport)
GF|CAY|Matoury (Cayenne - Felix Eboue Airport)
GF|MPY|Maripasoula Airport
GF|LDX|Saint-Laurent-du-Maroni Airport
PE|PCL|Pucallpa (Cap FAP David Abenzur Rengifo International Airport)
PE|CHM|Chimbote (FAP Lieutenant Jaime Andres de Montreuil Morales Airport)
PE|CIX|Chiclayo (Capitan FAP Jose A. Quinones Gonzalez International Airport)
PE|AYP|Ayacucho (Air Force Colonel Alfredo Mendivil Duarte Airport)
PE|LIM|Lima (Jorge Chavez International Airport)
PE|JAE|Jaen (Shumba Airport)
PE|JAU|Jauja (Francisco Carle Airport)
PE|JUL|Juliaca (Inca Manco Capac International Airport)
PE|CJA|Cajamarca (Mayor General FAP Armando Revoredo Iglesias Airport)
PE|ILQ|Ilo (General Jorge Fernandez Maldon Airport)
PE|TBP|Tumbes (Captain Pedro Canga Rodriguez International Airport)
PE|YMS|Yurimaguas (Moises Benzaquen Rengifo Airport)
PE|HUU|Huanuco (Alferez Fap David Figueroa Fernandini Airport)
PE|CHH|Chachapoyas Airport
PE|IQT|Iquitos (Coronel FAP Francisco Secada Vignetta International Airport)
PE|AQP|Arequipa (Rodriguez Ballon International Airport)
PE|TRU|Trujillo (Capitan FAP Carlos Martinez de Pinillos International Airport)
PE|TPP|Tarapoto (Cadete FAP Guillermo Del Castillo Paredes Airport)
PE|TCQ|Tacna (Coronel FAP Carlos Ciriani Santa Rosa International Airport)
PE|PEM|Puerto Maldonado (Padre Aldamiz International Airport)
PE|PIU|Piura (PAF Captain Guillermo Concha Iberico International Airport)
PE|TYL|Talara (Captain Victor Montes Arias International Airport)
PE|NZC|Nazca (Maria Reiche Neuman Airport)
PE|CUZ|Cusco (Alejandro Velasco Astete International Airport)
SR|EAX|Kwatta (Eduard Alexander Gummels Airport)
UY|PDP|Punta del Este (Capitan Corbeta CA Curbelo International Airport)
UY|MVD|Ciudad de la Costa (Carrasco General Cesareo L. Berisso International Airport)
UY|RVY|Rivera/Santana do Livramento (Pres. Gral. Oscar D. Gestido Binational Airport)
VE|BLA|Barcelona (General Jose Antonio Anzoategui International Airport)
VE|BNS|Barinas Airport
VE|BRM|Barquisimeto (Jacinto Lara International Airport)
VE|CAJ|Canaima Airport
VE|CUP|Carupano (General Francisco Bermudez Airport)
VE|CZE|Coro (Jose Leonardo Chirinos Airport)
VE|CUM|Cumana (Antonio Jose de Sucre Airport)
VE|LSP|Paraguana (Josefa Camejo International Airport)
VE|MAR|Maracaibo (La Chinita International Airport)
VE|PMV|Isla Margarita (Del Caribe Santiago Marino International Airport)
VE|CCS|Maiquetia Simon Bolivar International Airport
VE|MUN|Maturin (Jose Tadeo Monagas International Airport)
VE|PZO|Guyana City (General Manuel Carlos Piar International Airport)
VE|SVZ|San Antonio del Tachira (Juan Vicente Gomez International Airport)
VE|SNV|Santa Elena de Uairen Airport
VE|STD|Santo Domingo (Mayor Buenaventura Vivas International Airport)
VE|SOM|El Tigre (San Tome Airport)
VE|VLN|Valencia (Arturo Michelena International Airport)
VE|VIG|El Vigia (Juan Pablo Perez Alfonso Airport)
VE|VLV|Valera (Dr. Antonio Nicolas Briceno Airport)
BR|AUX|Araguaina Airport
GY|GEO|Georgetown (Cheddi Jagan International Airport)
GY|OGL|Ogle (Eugene F. Correia International Airport)
GY|KAI|Kaieteur Falls (Kaieteur Airport)
GY|LTM|Lethem Airport
AG|ANU|Osbourn (V. C. Bird International Airport)
BB|BGI|Bridgetown (Grantley Adams International Airport)
DM|DCF|Canefield Airport
DM|DOM|Marigot (Douglas-Charles Airport)
MQ|FDF|Fort-de-France (Martinique Aime Cesaire International Airport)
MF|SFG|Grand Case-l'Esperance Airport
BL|SBH|Gustavia (St. Jean Airport)
GP|GBJ|Grand-Bourg (Marie-Galante Airport)
GP|PTP|Pointe-a-Pitre (Maryse Conde International Airport)
GD|GND|Saint George's (Maurice Bishop International Airport)
VI|STT|Charlotte Amalie (Cyril E. King Airport)
VI|STX|Christiansted (Henry E. Rohlsen Airport)
PR|BQN|Aguadilla (Rafael Hernandez International Airport)
PR|CPX|Culebra (Benjamin Rivera Noriega Airport)
PR|SIG|San Juan (Fernando Luis Ribas Dominicci Airport)
PR|MAZ|Mayaguez (Eugenio Maria De Hostos Airport)
PR|PSE|Ponce (Mercedita International Airport)
PR|NRR|Ceiba (Jose Aponte de la Torre Airport)
PR|SJU|San Juan (Luis Munoz Marin International Airport)
PR|VQS|Vieques (Antonio Rivera Rodriguez Airport)
KN|SKB|Basseterre (Robert L. Bradshaw International Airport)
KN|NEV|Charlestown (Vance W. Amory International Airport)
LC|SLU|Castries (George F. L. Charles Airport)
LC|UVF|Vieux Fort (Hewanorra International Airport)
TM|BKN|Balkanabat International Airport
AW|AUA|Oranjestad (Queen Beatrix International Airport)
BQ|BON|Kralendijk (Flamingo International Airport)
CW|CUR|Willemstad (Hato International Airport)
BQ|EUX|Oranjestad (F. D. Roosevelt Airport)
SX|SXM|Sint Maarten (Princess Juliana International Airport)
BQ|SAB|Zion's Hill (Juancho E. Yrausquin Airport)
AI|AXA|The Valley (Clayton J. Lloyd International Airport)
MS|MNI|Gerald's Park (John A. Osborne Airport)
TT|TAB|Scarborough (A.N.R. Robinson International Airport)
TT|POS|Port of Spain (Piarco International Airport)
VG|EIS|Beef Island (Terrance B. Lettsome International Airport)
VG|VIJ|Spanish Town (Virgin Gorda Airport)
VC|SVD|Kingstown (Argyle International Airport)
VC|BQU|Bequia (J F Mitchell Airport)
VC|CIW|Canouan Airport
VC|MQS|Lovell (Mustique Airport)
VC|UNI|Union Island International Airport
BM|BDA|Hamilton (L.F. Wade International Airport)
KZ|ALA|Almaty International Airport
KZ|BXH|Balkhash Airport
KZ|TDK|Taldykorgan Airport
KZ|NQZ|Astana (Nursultan Nazarbayev International Airport)
KZ|KOV|Kokshetau International Airport
KZ|PPK|Petropavl International Airport
KZ|DMB|Taraz International Airport
KG|BSZ|Bishkek (Manas International Airport)
KG|OSS|Osh International Airport
KG|IKG|Karakol International Airport
KZ|CIT|Shymkent International Airport
KZ|HSA|Turkstan (Hazrat Sultan International Airport)
KZ|DZN|Zhezkazgan National Airport
KZ|KGF|Karaganda (Sary-Arka Airport)
KZ|BXY|Baikonur Krayniy International Airport
KZ|KZO|Kyzylorda (Korkyt Ata International Airport)
KZ|URA|Uralsk (Manshuk Mametova International Airport)
KZ|UKK|Ust-Kamenogorsk (Oskemen) (Oskemen International Airport)
KZ|PWQ|Pavlodar International Airport
KZ|PLX|Semey (Semei International Airport)
KZ|SCO|Aktau International Airport
KZ|GUW|Atyrau International Airport
KZ|AKX|Aktobe International Airport
KZ|KSN|Kostanay International Airport
AZ|GYD|Baku (Heydar Aliyev International Airport)
AZ|GNJ|Ganja International Airport
AZ|NAJ|Nakhchivan International Airport
AZ|GBB|Gabala International Airport
AZ|LHL|Lachin International Airport
KG|IKU|Tamchy (Issyk-Kul International Airport)
AM|LWN|Gyumri (Shirak International Airport)
AM|EVN|Yerevan (Zvartnots International Airport)
RU|YKS|Platon Oyunsky Yakutsk International Airport
RU|NER|Neryungri (Chulman Airport)
RU|MQJ|Khonuu (Moma Airport)
RU|OLZ|Olyokminsk Airport
RU|USR|Ust-Nera Airport
RU|VYI|Vilyuisk Airport
RU|ULK|Lensk Airport
RU|PYJ|Yakutia (Polyarny Airport)
RU|MJZ|Mirny Airport
RU|SYS|Saskylakh Airport
RU|SEK|Srednekolymsk Airport
RU|CKH|Chokurdah (Chokurdakh Airport)
RU|CYX|Cherskiy Airport
RU|IKS|Tiksi Airport
RU|ZKP|Zyryanka Airport
RU|ZIX|Zhigansk Airport
UG|KHX|Kihihi (Savannah Airstrip)
GE|KUT|Kopitnari (David the Builder Kutaisi International Airport)
GE|BUS|Alexander Kartveli Batumi International Airport
GE|SUI|Sukhumi (Vladislav Ardzinba Sukhum International Airport)
GE|TBS|Tbilisi International Airport
RU|BQS|Blagoveschensk (Ignatyevo Airport)
RU|KHV|Khabarovsk Novy Airport
RU|KXK|Komsomolsk-on-Amur Airport
RU|DYR|Anadyr (Ugolny Yuri Ryktheu Airport)
RU|KPW|Keperveem Airport
RU|GDX|Magadan (Sokol Airport)
RU|PWE|Apapelgino (Pevek Airport)
RU|NLI|Nikolayevsk-na-Amure Airport
RU|OHO|Okhotsk Airport
RU|PKC|Petropavlovsk-Kamchatsky (Yelizovo Airport)
RU|UUS|Yuzhno-Sakhalinsk International Airport
RU|VVO|Artyom (Vladivostok International Airport)
RU|HTA|Chita-Kadala International Airport
RU|BTK|Bratsk Airport
RU|IKT|Irkutsk International Airport
RU|UKX|Ust-Kut Airport
RU|UUD|Ulan Ude (Baikal International Airport)
RU|ARH|Archangelsk (Talagi Airport)
RU|NNM|Naryan Mar Airport
RU|AMV|Amderma Airport
RU|KSZ|Kotlas Airport
RU|LED|St. Petersburg (Pulkovo Airport)
RU|MMK|Emperor Nicholas II Murmansk Airport
RU|PKV|Princess Olga Pskov International Airport
RU|PES|Petrozavodsk Airport
RU|CEE|Cherepovets Airport
RU|VUS|Velikiy Ustyug Airport
BY|BQT|Brest International Airport
BY|GME|Gomel Airport
RU|KGD|Kaliningrad (Khrabrovo Airport)
BY|MSQ|Minsk National Airport
BY|MVQ|Mogilev Airport
RU|ABA|Abakan International Airport
RU|BAX|Barnaul Gherman Titov International Airport
RU|KEJ|Alexei Leonov Kemerovo International Airport
RU|EIE|Yeniseysk Airport
RU|VEO|Severo-Yeniseysk Airport
RU|VAQ|Vanavara Airport
RU|KJA|Krasnoyarsk International Airport
RU|KCY|Krasnoyarsk Cheremshanka Airport
RU|KYZ|Kyzyl Airport
RU|OVB|Novosibirsk Tolmachevo Airport
RU|OMS|Omsk Central Airport
RU|TOF|Tomsk Kamov Airport
RU|NOZ|Novokuznetsk (Spichenkovo Airport)
RU|HTG|Khatanga Airport
RU|IAA|Igarka Airport
RU|NSK|Norilsk (Alykel International Airport)
RU|GDZ|Gelendzhik Airport
RU|KRR|Krasnodar Pashkovsky International Airport
RU|GRV|Akhmat Kadyrov Grozny International Airport
RU|MCX|Makhachkala Uytash International Airport
RU|MRV|Mineralnyye Vody (Mineralnye Vody Airport)
RU|NAL|Nalchik Airport
RU|OGZ|Vladikavkaz Beslan International Airport
RU|IGT|Sunzha (Magas Airport)
RU|STW|Stavropol Shpakovskoye Airport
RU|AER|Sochi International Airport
RU|ASF|Astrakhan Narimanovo Boris M. Kustodiev International Airport
RU|ESL|Elista Airport
RU|VOG|Volgograd International Airport
RU|CEK|Kurchatov Chelyabinsk International Airport
RU|MQF|Magnitogorsk International Airport
RU|SBT|Sabetta International Airport
RU|BVJ|Bovanenkovo Airport
RU|SLY|Salekhard Airport
RU|HMA|Khanty-Mansiysk (Khanty Mansiysk Airport)
RU|NYA|Nyagan Airport
RU|EYK|Beloyarskiy Airport
RU|OVS|Sovetskiy Airport
RU|URJ|Uray Airport
RU|IJK|Izhevsk Airport
RU|KVX|Kirov (Pobedilovo Airport)
RU|NYM|Nadym Airport
RU|NUX|Novy Urengoy Airport
RU|NJC|Nizhnevartovsk Airport
RU|PEE|Perm International Airport
RU|KGP|Kogalym International Airport
RU|NOJ|Noyabrsk Airport
RU|SGC|Surgut International Airport
RU|SVX|Yekaterinburg (Koltsovo Airport)
RU|RMZ|Tobolsk Remezov Airport
RU|TJM|Tyumen (Roshchino International Airport)
RU|KRO|Kurgan Airport
TM|ASB|Ashgabat International Airport
TM|KRW|Turkmenbasy International Airport
TM|MYP|Mary International Airport
TM|TAZ|Dasoguz (Dashoguz International Airport)
TM|CRZ|Turkmenabat International Airport
TJ|DYU|Dushanbe International Airport
TJ|TJU|Kulob International Airport
TJ|LBD|Khujand International Airport
TJ|KQT|Bokhtar International Airport
UZ|NMA|Namangan International Airport
UZ|AZN|Andijan International Airport
UZ|FEG|Fergana International Airport
UZ|NCU|Nukus International Airport
UZ|UGC|Urgench International Airport
UZ|NVI|Navoi International Airport
UZ|BHK|Bukhara International Airport
UZ|SKD|Samarkand International Airport
UZ|TMJ|Termez Airport
UZ|TVT|Tashkent-Khumo International Airport
UZ|TAS|Tashkent International Airport
UZ|OMN|Zomin Airport
RU|KMW|Kostroma Sokerkino Airport
RU|IWA|Ivanovo South Airport
RU|ZIA|Moscow (Zhukovsky International Airport)
RU|DME|Moscow (Domodedovo International Airport)
RU|IAR|Tunoshna (Golden Ring Yaroslavl International Airport)
RU|SVO|Moscow (Sheremetyevo International Airport)
RU|VOZ|Voronezh International Airport
RU|VKO|Moscow (Vnukovo International Airport)
RU|UCT|Ukhta Airport
RU|PEX|Pechora Airport
RU|USK|Usinsk Airport
RU|VKT|Vorkuta Airport
RU|SCW|Syktyvkar Airport
RU|GOJ|Nizhny Novgorod / Strigino International Airport
RU|UUA|Bugulma Airport
RU|KZN|Kazan International Airport
RU|NBC|Nizhnekamsk (Begishevo Airport)
RU|CSY|Cheboksary Airport
RU|ULV|Ulyanovsk Baratayevka Airport
RU|ULY|Cherdakly (Ulyanovsk Vostochny Airport)
RU|REN|Orenburg Central Airport
RU|OSW|Orsk Airport
RU|PEZ|Penza Airport
RU|SKX|Saransk International Airport
RU|BWO|Balakovo Airport
RU|GSV|Saratov (Gagarin International Airport)
RU|UFA|Ufa International Airport
RU|KUF|Samara (Kurumoch International Airport)
IN|REW|Rewa Airport, Chorhata, REWA
IN|GDB|Gondia Airport
IN|AMD|Ahmedabad (Sardar Vallabh Patel International Airport)
IN|IXU|Aurangabad Airport
IN|BOM|Mumbai (Chhatrapati Shivaji Maharaj International Airport)
IN|BHJ|Bhuj Airport
IN|IXG|Belgaum (Belagavi Airport)
IN|BDQ|Vadodara International Airport
IN|BHO|Bhopal (Raja Bhoj International Airport)
IN|BHU|Bhavnagar Airport
IN|HBX|Hubballi Airport
IN|HSR|Rajkot International Airport
IN|IDR|Indore (Devi Ahilya Bai Holkar International Airport)
IN|JLR|Jabalpur Airport
IN|JGA|Jamnagar Airport
IN|IXY|Kandla Airport
IN|HJR|Khajuraho Airport
IN|KLH|Kolhapur Airport
IN|IXK|Keshod Airport
IN|LTU|Latur (Murod Kond Airport)
IN|NDC|Nanded Airport
IN|NAG|Nagpur (Dr. Babasaheb Ambedkar International Airport)
IN|ISK|Nashik International Airport
IN|PNQ|Pune International Airport
IN|PBD|Porbandar Airport
IN|RPR|Raipur (Swami Vivekananda Airport)
IN|SAG|Kakadi (Shirdi International Airport)
IN|STV|Surat International Airport
IN|UDR|Udaipur (Maharana Pratap Airport)
LK|CMB|Bandaranaike International Colombo Airport
LK|BTC|Batticaloa International Airport
LK|RML|Colombo Ratmalana International Airport
LK|JAF|Jaffna International Airport
LK|KCT|Galle (Koggala Airport)
LK|TRR|Trincomalee (China Bay Airport)
LK|HRI|Mattala Rajapaksa International Airport
KH|BBM|Battambang Airport
KH|SAI|Siem Reap-Angkor International Airport
KH|KOS|Preah Sihanouk (Sihanouk International Airport)
IN|IXA|Agartala - Maharaja Bir Bikram Airport
IN|IXB|Siliguri (Bagdogra Airport)
IN|SHL|Shillong Airport
IN|VNS|Varanasi (Lal Bahadur Shastri International Airport)
IN|BBI|Bhubaneswar (Biju Patnaik International Airport)
IN|PAB|Bilaspur Airport
IN|CCU|Kolkata (Netaji Subhash Chandra Bose International Airport)
IN|RDP|Durgapur (Kazi Nazrul Islam Airport)
IN|DBR|Darbhanga Airport
IN|GOP|Gorakhpur Airport
IN|GAU|Guwahati (Lokpriya Gopinath Bordoloi International Airport)
IN|GAY|Gaya Airport
IN|IMF|Imphal (Bir Tikendrajit International Airport)
IN|JRH|Jorhat Airport
IN|IXS|Silchar Airport
IN|AJL|Aizawl (Lengpui) (Lengpui Airport)
IN|IXI|Lilabari North Lakhimpur Airport
IN|DIB|Dibrugarh Airport
IN|DMU|Dimapur Airport
IN|PAT|Patna (Jay Prakash Narayan Airport)
IN|IXR|Ranchi (Birsa Munda Airport)
IN|TEZ|Tezpur Airport
IN|UKE|Bhawanipatna (Utkela Airport)
BD|BZL|Barisal Airport
BD|CXB|Cox's Bazar Airport
BD|CGP|Chattogram (Chittagong) (Shah Amanat International Airport)
BD|DAC|Dhaka (Hazrat Shahjalal International Airport)
BD|JSR|Jashore (Jessore) (Jessore Airport)
BD|RJH|Rajshahi (Shah Makhdum Airport)
BD|SPD|Saidpur Airport
BD|ZYL|Sylhet (Osmany International Airport)
HK|HKG|Hong Kong International Airport
IN|AGR|Agra Airport / Agra Air Force Station
IN|IXD|Allahabad (Prayagraj Airport)
IN|ATQ|Amritsar (Sri Guru Ram Das Ji International Airport)
IN|KUU|Bhuntar (Kullu Manali Airport)
IN|BEK|Bareilly Air Force Station
IN|IXC|Chandigarh (Shaheed Bhagat Singh International Airport)
IN|KNU|Kanpur Airport
IN|DED|Dehradun (Jauligrant) (Dehradun Jolly Grant Airport)
IN|DEL|New Delhi (Indira Gandhi International Airport)
IN|DHM|Kangra Airport
IN|GWL|Gwalior Airport
IN|HSS|Hisar (Maharaja Agrasen International Airport)
IN|HWR|Halwara International Airport
IN|JDH|Jodhpur Airport
IN|JAI|Jaipur International Airport
IN|JSA|Jaisalmer Airport
IN|IXJ|Jammu Airport
IN|KQH|Ajmer (Kishangarh) (Kishangarh Airport Ajmer)
IN|IXL|Leh Kushok Bakula Rimpochee Airport
IN|LKO|Lucknow (Chaudhary Charan Singh International Airport)
IN|MZS|Moradabad Airport
IN|IXP|Pathankot Airport
IN|PGH|Pantnagar Airport
IN|SXR|Srinagar International Airport
LA|LPQ|Luang Phabang International Airport
LA|PKZ|Pakse International Airport
LA|VTE|Vientiane (Wattay International Airport)
MO|MFM|Nossa Senhora do Carmo (Macau International Airport)
NP|BWA|Siddharthanagar (Bhairahawa) (Gautam Buddha International Airport)
NP|JKR|Janakpur Airport
NP|KTM|Kathmandu (Tribhuvan International Airport)
NP|LUA|Lukla (Tenzing-Hillary Airport)
NP|KEP|Nepalgunj Airport
NP|PKR|Pokhara Domestic Airport
NP|TPJ|Taplejung Airport
NP|BIR|Biratnagar Airport
IN|AGX|Agatti Airport
IN|BLR|Kempegowda International Airport Bengaluru
IN|VGA|Vijayawada International Airport
IN|CJB|Coimbatore International Airport
IN|COK|Kochi (Cochin International Airport)
IN|CCJ|Calicut International Airport
IN|CDP|Kadapa Airport
IN|GOX|Mopa (Manohar International Airport)
IN|GOI|Vasco da Gama (Goa Dabolim International Airport)
IN|HYD|Hyderabad (Rajiv Gandhi International Airport)
IN|CNN|Kannur International Airport
IN|KJB|Orvakal (Kurnool Airport)
IN|IXM|Madurai Airport
IN|IXE|Mangaluru International Airport
IN|MAA|Chennai International Airport
IN|MYQ|Mysore Airport
IN|IXZ|Port Blair (Veer Savarkar International Airport / INS Utkrosh)
IN|PNY|Puducherry (Pondicherry) (Pondicherry Airport)
IN|RJA|Madhurapudi (Rajahmundry Airport)
IN|TIR|Tirupati International Airport
IN|TRZ|Tiruchirappalli International Airport
IN|TRV|Thiruvananthapuram International Airport
IN|VTZ|Visakhapatnam (Alluri Sitarama Raju International Airport (Vizag))
BT|PBH|Paro International Airport
MV|NMF|Noonu Atoll (Maafaru International Airport)
MV|GAN|Gan International Airport
MV|HAQ|Haa Dhaalu Atoll (Hanimaadhoo International Airport)
MV|KDO|Kadhdhoo Airport
MV|MLE|Male (Velana International Airport)
MV|KDM|Huvadhu Atoll (Kaadedhdhoo Airport)
MV|VAM|Villa International Airport Maamigili
TH|DMK|Bangkok (Don Mueang International Airport)
TH|TDX|Laem Ngop (Trat Airport)
TH|BKK|Bangkok (Suvarnabhumi Airport)
TH|UTP|U-Tapao-Rayong-Pattaya International Airport
TH|CNX|Chiang Mai International Airport
TH|HGN|Mae Hong Son Airport
TH|LPT|Lampang Airport
TH|NNT|Nan Airport
TH|CEI|Mae Fah Luang - Chiang Rai International Airport
TH|PHY|Phetchabun Airport
TH|HHQ|Hua Hin Airport
TH|MAQ|Mae Sot Airport
TH|THS|Sukhothai Airport
TH|PHS|Phitsanulok Airport
TH|URT|Surat Thani Airport
TH|NAW|Narathiwat Airport
TH|CJM|Chumphon Airport
TH|NST|Nakhon Si Thammarat Airport
TH|KBV|Krabi International Airport
TH|USM|Na Thon (Ko Samui Island) (Samui International Airport)
TH|HKT|Phuket International Airport
TH|UNN|Ranong Airport
TH|HDY|Hat Yai International Airport
TH|TST|Trang Airport
TH|UTH|Udon Thani International Airport
TH|SNO|Sakon Nakhon Airport
TH|PXR|Surin Airport
TH|KKC|Khon Kaen Airport
TH|LOE|Loei Airport
TH|BFV|Buriram (Buri Ram Airport)
TH|UBP|Ubon Ratchathani Airport
TH|ROI|Roi Et Airport
TH|KOP|Nakhon Phanom Airport
VN|BMV|Buon Ma Thuot Airport
VN|HPH|Haiphong (Hai An) (Cat Bi International Airport)
VN|CAH|Ca Mau City (Ca Mau Airport)
VN|CXR|Nha Trang/nha Trang aiurportCam Ranh (Cam Ranh International Airport / Cam Ranh Air Base)
VN|VCS|Con Dao Airport
VN|VCA|Can Tho International Airport
VN|DIN|Dien Bien Phu Airport
VN|VDH|Dong Hoi Airport
VN|DLI|Da Lat (Lien Khuong Airport)
VN|DAD|Da Nang International Airport
VN|HAN|Hanoi (Soc Son) (Noi Bai International Airport)
VN|HUI|Hue (Phu Bai International Airport)
VN|UIH|Quy Nohn (Phu Cat Airport)
VN|PXU|Pleiku Airport
VN|PQC|Phu Quoc Island (Phu Quoc International Airport)
VN|VKG|Rach Gia Airport
VN|TBB|Tuy Hoa (Dong Tac Airport)
VN|SGN|Ho Chi Minh City (Tan Son Nhat International Airport)
VN|VDO|Van Don International Airport
VN|VII|Vinh Airport
MM|TVY|Dawei Airport
MM|HEH|Heho Airport
MM|KET|Kengtung Airport
MM|KYP|Kyaukpyu Airport
MM|KAW|Kawthoung Airport
MM|LIW|Loikaw Airport
MM|LSH|Lashio Airport
MM|MDL|Mandalay International Airport
MM|MGZ|Mkeik (Myeik Airport)
MM|MYT|Myitkyina Airport
MM|MOG|Mong Hsat Airport
MM|NYT|Naypyitaw (Nay Pyi Taw International Airport)
MM|PBU|Putao Airport
MM|AKY|Sittwe Airport
MM|SNW|Thandwe Airport
MM|THL|Tachileik Airport
MM|RGN|Yangon International Airport
ID|UPG|Makassar (Sultan Hasanuddin International Airport)
ID|BIK|Biak (Frans Kaisiepo Airport)
ID|TIM|Timika (Mozes Kilangin Airport)
ID|BMU|Bima (Sultan Muhammad Salahuddin Airport)
ID|DPS|Kuta, Badung (Denpasar I Gusti Ngurah Rai International Airport)
ID|LOP|Mataram (Pujut, Lombok Tengah) (Lombok International Airport)
ID|TTE|Ternate (Sultan Babullah Airport)
ID|TRT|Toraja Airport
ID|PLW|Palu (Mutiara - SIS Al-Jufrie Airport)
ID|PKY|Palangkaraya (Tjilik Riwut Airport)
ID|YIA|Yogyakarta International Airport
ID|CXP|Cilacap (Tunggul Wulung Airport)
ID|DJJ|Sentani (Dortheys Hiyo Eluay International Airport)
ID|OKL|Oksibil Airport
ID|MKQ|Merauke (Mopah International Airport)
ID|TMH|Tanah Merah Airport
ID|BPN|Balikpapan (Sultan Aji Muhammad Sulaiman Sepinggan International Airport)
ID|TRK|Tarakan (Juwata International Airport / Suharnoko Harbani AFB)
ID|AAP|Samarinda (Aji Pangeran Tumenggung Pranoto International Airport)
ID|NAH|Tabukan Utara, Sangihe Islands (Naha Airport)
ID|MDC|Manado (Sam Ratulangi International Airport)
ID|TJG|Tanta-Tabalong (Warukin Airport)
ID|BDJ|Banjarbaru (Syamsudin Noor International Airport)
ID|LUV|Langgur (Karel Sadsuitubun Airport)
ID|NAM|Namniwel Airport
ID|AMQ|Ambon (Pattimura International Airport)
ID|BEJ|Tanjung Redeb - Borneo Island (Kalimarau Airport)
ID|MLG|Malang (Abdul Rachman Saleh Airport)
ID|JOG|Yogyakarta (Adisutjipto International Airport)
ID|SOC|Surakarta (Adisoemarmo International Airport)
ID|SUB|Surabaya (Juanda International Airport)
ID|SRG|Semarang (Jenderal Ahmad Yani Airport)
ID|FKQ|Fakfak Airport
ID|KNG|Kaimana (Utarom Airport)
ID|MKW|Manokwari (Rendani Airport)
ID|SOQ|Sorong (Domine Eduard Osok Airport)
ID|KOE|Kupang (El Tari Airport)
ID|WMX|Wamena Airport
ID|WNI|Wangi-wangi Island (Matahora Airport)
ID|KXB|Kolaka (Sangia Nibandera Airport)
MY|BTU|Bintulu Airport
MY|KCH|Kuching International Airport
MY|LMN|Limbang Airport
MY|MKM|Mukah Airport
MY|MUR|Marudi Airport
MY|MYY|Miri Airport
MY|SBW|Sibu Airport
MY|BBN|Bario Airport
MY|LDU|Lahad Datu Airport
MY|BKI|Kota Kinabalu International Airport
MY|LBU|Labuan Airport
MY|SDK|Sandakan Airport
MY|TWU|Tawau Airport
MY|MZV|Mulu Airport
BN|BWN|Bandar Seri Begawan (Brunei International Airport)
ID|PKU|Pekanbaru (Sultan Syarif Kasim II International Airport / Roesmin Nurjadin AFB)
ID|DUM|Dumai (Pinang Kampai Airport)
ID|KJT|Kertajati International Airport
ID|BDO|Bandung (Husein Sastranegara International Airport)
ID|BTH|Batam (Hang Nadim International Airport)
ID|TNJ|Tanjung Pinang-Bintan Island (Raja Haji Fisabilillah International Airport)
ID|HLP|Jakarta (Halim Perdanakusuma International Airport)
ID|CGK|Jakarta (Soekarno-Hatta International Airport)
ID|TKG|Bandar Lampung (Radin Inten II International Airport)
ID|GNS|Gunungsitoli (Binaka Airport)
ID|KNO|Beringin (Kualanamu International Airport)
ID|FLZ|Sibolga (Pinangsori) (Dr. Ferdinand Lumban Tobing Airport)
ID|LSR|Kutacane (Alas Leuser Airport)
ID|NPO|Nanga Pinoh-Borneo Island (Nanga Pinoh Airport)
ID|KTG|Ketapang (Rahadi Osman Airport)
ID|NTX|Ranai-Natuna Besar Island (Ranai Airport)
ID|PNK|Pontianak (Supadio International Airport)
ID|PSU|Putussibau-Borneo Island (Pangsuma Airport)
ID|SQG|Sintang (Tebelian Airport)
ID|PGK|Pangkal Pinang (Depati Amir Airport)
ID|BKS|Bengkulu (Fatmawati Soekarno Airport)
ID|PLM|Palembang (Sultan Mahmud Badaruddin II Airport)
ID|PDO|Talang Gudang-Sumatra Island (Pendopo Airport)
ID|PDG|Padang (Katapiang) (Minangkabau International Airport)
ID|MEQ|Kuala Pesisir (Cut Nyak Dhien Airport)
ID|TXE|Takengon (Rembele Airport)
ID|BTJ|Banda Aceh (Sultan Iskandar Muda International Airport)
MY|TOD|Tioman Island (Tioman Airport)
MY|AOR|Alor Satar (Sultan Abdul Halim Airport)
MY|KBR|Kota Baharu (Sultan Ismail Petra Airport)
MY|KUA|Kuantan Airport
MY|IPH|Ipoh (Sultan Azlan Shah Airport)
MY|JHB|Johor Bahru (Senai International Airport)
MY|KUL|Sepang (Kuala Lumpur International Airport)
MY|LGK|Langkawi International Airport
MY|MKZ|Malacca International Airport
MY|TGG|Kuala Terengganu (Sultan Mahmud Airport)
MY|PEN|Penang International Airport
MY|SZB|Subang (Sultan Abdul Aziz Shah International Airport)
TL|UAI|Suai (Commander in Chief of FALINTIL, Kay Rala Xanana Gusmao, International Airport)
TL|DIL|Dili (Presidente Nicolau Lobato International Airport)
TL|BCH|Baucau Airport
TL|OEC|Oecussi-Ambeno (Oecusse Route of the Sandalwood International Airport)
SG|XSP|Seletar Airport
SG|SIN|Singapore Changi Airport
AU|ALH|Albany Airport
AU|ARM|Armidale Airport
AU|AYQ|Yulara (Ayers Rock Connellan Airport)
AU|BCI|Barcaldine Airport
AU|ASP|Alice Springs Airport
AU|BNE|Brisbane International Airport
AU|OOL|Gold Coast Airport
AU|BKQ|Blackall Airport
AU|CNS|Cairns International Airport
AU|CTL|Charleville Airport
AU|BVI|Birdsville Airport
AU|BHQ|Broken Hill Airport
AU|HTI|Hamilton Island Airport
AU|BEU|Bedourie Airport
AU|BRK|Bourke Airport
AU|ISA|Mount Isa Airport
AU|MKY|Mackay Airport
AU|BNK|Ballina Byron Gateway Airport
AU|OKY|Oakey Army Aviation Centre
AU|BQL|Boulia Airport
AU|PPP|Proserpine Whitsunday Coast Airport
AU|ROK|Rockhampton Airport
AU|BME|Broome International Airport
AU|MCY|Maroochydore (Sunshine Coast Airport)
AU|BHS|Bathurst Airport
AU|TSV|Townsville Airport / RAAF Base Townsville
AU|BDB|Bundaberg Airport
AU|WEI|Weipa Airport
AU|WTB|Toowoomba Wellcamp Airport
AU|CVQ|Carnarvon Airport
AU|CAZ|Cobar Airport
AU|CPD|Coober Pedy Airport
AU|CNJ|Cloncurry Airport
AU|CED|Ceduna Airport
AU|CFS|Coffs Harbour Airport
AU|CTN|Cooktown Airport
AU|CMA|Cunnamulla Airport
AU|CNB|Coonamble Airport
AU|CUQ|Coen Airport
AU|OOM|Cooma Snowy Mountains Airport
AU|DPO|Devonport Airport
AU|ELC|Elcho Island Airport
AU|EMD|Emerald Airport
AU|EPR|Esperance Airport
AU|FIZ|Fitzroy Crossing Airport
AU|GET|Moonyoonooka (Geraldton Airport)
AU|GLT|Gladstone Airport
AU|GTE|Groote Eylandt Airport
AU|GFF|Griffith Airport
AU|HVB|Hervey Bay Airport
AU|HID|Horn Island Airport
AU|MHU|Mount Hotham Airport
AU|KNS|King Island Airport
AU|KWM|Kowanyama Airport
AU|KGC|Kingscote Airport
AU|LNO|Leonora Airport
AU|IRG|Lockhart River Airport
AU|LSY|Lismore Airport
AU|LHG|Lightning Ridge Airport
AU|LRE|Longreach Airport
AU|LER|Leinster Airport
AU|AVV|Geelong/Melbourne (Melbourne Avalon International Airport)
AU|ABX|East Albury (Albury Airport)
AU|MKR|Meekatharra Airport
AU|MEB|Essendon Fields (Melbourne Essendon Airport)
AU|MIM|Merimbula Airport
AU|MNG|Maningrida Airport
AU|HBA|Hobart (Cambridge) (Hobart International Airport)
AU|MQL|Mildura Airport
AU|LST|Launceston (Western Junction) (Launceston Airport)
AU|MBW|Melbourne Moorabbin Airport
AU|MEL|Melbourne Airport
AU|MMG|Mount Magnet Airport
AU|MRZ|Moree Airport
AU|MOV|Moranbah Airport
AU|MYA|Moruya Airport
AU|MGB|Mount Gambier Airport
AU|NRA|Narrandera Airport
AU|NAA|Narrabri Airport
AU|NTN|Normanton Airport
AU|ZNE|Newman Airport
AU|ADL|Adelaide International Airport
AU|PUG|Port Augusta Airport
AU|PBO|Paraburdoo Airport
CC|CCK|West Island (Cocos (Keeling) Islands Airport)
AU|DRW|Darwin International Airport / RAAF Darwin
AU|GOV|Nhulunbuy (Gove Airport)
AU|KTA|Karratha Airport
AU|KGI|Broadwood (Kalgoorlie Boulder Airport)
AU|PKE|Parkes Airport
AU|KNX|East Kimberley Regional (Kununurra) Airport
AU|PLO|Port Lincoln Airport
AU|LEA|Exmouth (Learmonth Airport)
AU|PQQ|Port Macquarie Airport
AU|PTJ|Portland Airport
AU|PHE|Port Hedland International Airport
AU|PER|Perth International Airport
CX|XCH|Flying Fish Cove (Christmas Island International Airport)
AU|ULP|Quilpie Airport
AU|RMA|Roma Airport
AU|CBR|Canberra Airport
AU|DBO|Dubbo City Regional Airport
AU|MJK|Denham (Shark Bay Airport)
AU|SNB|Milikapiti (Snake Bay Airport)
NF|NLK|Burnt Pine (Norfolk Island International Airport)
AU|SYD|Sydney (Mascot) (Sydney Kingsford Smith International Airport)
AU|TMW|Tamworth Airport
AU|WGA|Forest Hill (Wagga Wagga Airport)
AU|XTG|Thargomindah Airport
AU|THG|Biloela (Thangool Airport)
AU|TCA|Tennant Creek Airport
AU|WNR|Windorah Airport
AU|WYA|Whyalla Airport
AU|WGE|Walgett Airport
AU|NTL|Williamtown (Newcastle Airport)
AU|WUN|Wiluna Airport
AU|WIN|Winton Airport
AU|BWT|Burnie (Wynyard Airport)
CN|PEK|Beijing Capital International Airport
CN|PKX|Beijing Daxing International Airport
CN|CDE|Chengde Puning Airport
CN|CIF|Chifeng Yulong Airport
CN|BPE|Qinhuangdao (Changli) (Qinhuangdao Beidaihe Airport)
CN|DSN|Ordos Ejin Horo International Airport
CN|DAT|Datong Yungang International Airport
CN|ERL|Erenhot Saiwusu International Airport
CN|YIE|Arxan Yi'ershi Airport
CN|HDG|Handan Airport
CN|HUO|Holingol Huolinhe Airport
CN|HLD|Hulunbuir Hailar Airport
CN|LFQ|Linfen (Yaodu) (Linfen Yaodu Airport)
CN|LLV|Luliang Dawu Airport
CN|NZH|Manzhouli Xijiao Airport
CN|BAV|Baotou Donghe International Airport
CN|SZH|Shuozhou Zirun Airport
CN|SJW|Shijiazhuang Zhengding International Airport
CN|TSN|Tianjin Binhai International Airport
CN|TGO|Tongliao Airport
CN|UCB|Ulanqab Jining Airport
CN|WUA|Wuhai Airport
CN|XIL|Xilinhot Airport
CN|YCU|Yuncheng (Yanhu) (Yuncheng Yanhu International Airport)
CN|TYN|Taiyuan Wusu International Airport
CN|RLK|Bayannur Tianjitai Airport
CN|ZQZ|Zhangjiakou Ningyuan Airport
CN|NZL|Zhalantun Genghis Khan Airport
CN|BHY|Beihai Fucheng Airport
CN|AEB|Baise (Tianyang) (Baise (Bose) Bama Airport)
CN|CGD|Changde (Dingcheng) (Changde Taohuayuan Airport)
CN|HJJ|Huaihua Zhijiang Airport
CN|HCZ|Chenzhou Beihu Airport
CN|DYG|Zhangjiajie (Yongding) (Zhangjiajie Hehua International Airport)
CN|FUO|Foshan (Nanhai) (Foshan Shadi Airport)
CN|CAN|Guangzhou (Huadu) (Guangzhou Baiyun International Airport)
CN|CSX|Changsha (Changsha) (Changsha Huanghua International Airport)
CN|HCJ|Hechi (Jinchengjiang) (Hechi Jinchengjiang Airport)
CN|HNY|Hengyang Nanyue Airport
CN|HUZ|Huizhou (Pingtan) (Huizhou Pingtan Airport)
CN|KWL|Guilin (Lingui) (Guilin Liangjiang International Airport)
CN|LLF|Yongzhou Lingling Airport
CN|NNG|Nanning (Jiangnan) (Nanning Wuxu International Airport)
CN|SWA|Jieyang (Rongcheng) (Jieyang Chaoshan International Airport)
CN|ZUH|Zhuhai (Jinwan) (Zhuhai Jinwan Airport)
CN|WGN|Shaoyang (Wugang) (Shaoyang Wugang Airport)
CN|SZX|Shenzhen Bao'an International Airport
CN|WUZ|Tangbu (Wuzhou Xijiang Airport)
CN|YLX|Yulin Fumian Airport
CN|YYA|Yueyang (Yueyanglou) (Yueyang Sanhe Airport)
CN|LZH|Liuzhou (Liujiang) (Liuzhou Bailian Airport / Bailian Air Base)
CN|ZHA|Zhanjiang Wuchuan International Airport
CN|CGO|Zhengzhou Xinzheng International Airport
CN|EHU|Ezhou Huahu International Airport
CN|ENH|Enshi (Enshi) (Enshi Xujiaping Airport)
CN|WUH|Wuhan (Huangpi) (Wuhan Tianhe International Airport)
CN|SHS|Jingzhou (Shashi) (Jingzhou Shashi Airport)
CN|LYA|Luoyang (Laocheng) (Luoyang Beijiao Airport)
CN|HPG|Shennongjia (Hongping) (Shennongjia Hongping Airport)
CN|WDS|Shiyan (Maojian) (Shiyan Wudangshan Airport)
CN|XFN|Xiangyang (Xiangzhou) (Xiangyang Liuji Airport)
CN|XAI|Xinyang Minggang Airport
CN|YIH|Yichang (Xiaoting) (Yichang Sanxia Airport)
CN|HAK|Haikou (Meilan) (Haikou Meilan International Airport)
CN|BAR|Qionghai (Basuo) (Qionghai Bo'ao Airport)
CN|SYX|Sanya (Tianya) (Sanya Phoenix International Airport)
KP|RGO|Hoemun-ri (Orang (Chongjin) Airport)
KP|FNJ|Pyongyang Sunan International Airport
KP|DSO|Sondong-ni (Sondok Airport)
KP|WOS|Wonsan Kalma Airport
CN|DNH|Dunhuang Mogao International Airport
CN|HXD|Haixi Delingha Airport
CN|GMQ|Golog (Maqen) (Golog Maqen Airport)
CN|GOQ|Golmud Airport
CN|GYU|Guyuan (Yuanzhou) (Guyuan Liupanshan Airport)
CN|HTT|Mengnai (Huatugou Airport)
CN|HZG|Hanzhong (Chenggu) (Hanzhong Chenggu Airport)
CN|INC|Yinchuan Hedong International Airport
CN|JIC|Jinchang Jinchuan Airport
CN|JGN|Jiayuguan International Airport
CN|LHW|Lanzhou (Yongdeng) (Lanzhou Zhongchuan International Airport)
CN|LNL|Longnan (Cheng) (Longnan Chengzhou Airport)
CN|IQN|Qingyang (Xifeng) (Qingyang Xifeng Airport)
CN|THQ|Tianshui (Maiji) (Tianshui Maijishan Airport)
CN|GXH|Gannan (Xiahe) (Gannan Xiahe Airport)
CN|XNN|Haidong (Huzhu Tu Autonomous County) (Xining Caojiabao International Airport)
CN|XIY|Xi'an Xianyang International Airport
CN|ENY|Yan'an (Baota) (Yan'an Nanniwan Airport)
CN|UYN|Yulin Yuyang Airport
CN|YUS|Yushu (Batang) (Yushu Batang Airport)
CN|ZHY|Zhongwei (Shapotou) (Zhongwei Shapotou Airport)
CN|YZY|Zhangye (Ganzhou) (Zhangye Ganzhou Airport)
MN|AVK|Arvaikheer Airport
MN|LTI|Altai Airport
MN|BYN|Bayankhongor Airport
MN|UGA|Bulgan Airport
MN|COQ|Choibalsan Airport
MN|UBN|Ulaanbaatar (Sergelen) (Ulaanbaatar Chinggis Khaan International Airport)
MN|DLZ|Dalanzadgad Airport
MN|HVD|Khovd Airport
MN|MXV|Moron Airport
MN|ULO|Ulaangom Airport
MN|ULG|Olgii Mongolei International Airport
CN|BSD|Baoshan (Longyang) (Baoshan Yunrui Airport)
CN|CWJ|Lincang (Cangyuan) (Cangyuan Washan Airport)
CN|DLU|Dali (Xiaguan) (Dali Fengyi Airport)
CN|DIG|Diqing (Shangri-La) (Diqing Shangri-La Airport)
CN|JHG|Jinghong (Gasa) (Xishuangbanna Gasa International Airport)
CN|JMJ|Pu'er (Lancang) (Lancang Jingmai Airport)
CN|LNJ|Lincang Boshang Airport
CN|LJG|Lijiang Sanyi International Airport
CN|LUM|Dehong (Mangshi) (Dehong Mangshi International Airport)
CN|KMG|Kunming Changshui International Airport
CN|XMN|Xiamen Gaoqi International Airport
CN|AQG|Anqing Tianzhushan Airport / Anqing North Air Base
CN|CZX|Changzhou Benniu International Airport
CN|KHN|Nanchang Changbei International Airport
CN|DOY|Dongying (Kenli) (Dongying Shengli Airport)
CN|FUG|Yingzhou, Fuyang (Fuyang Xiguan Airport)
CN|FOC|Fuzhou (Changle) (Fuzhou Changle International Airport)
CN|HGH|Hangzhou Xiaoshan International Airport
CN|HZA|Heze (Dingtao) (Heze Mudan Airport)
CN|JDZ|Jingdezhen Luojia Airport
CN|JNG|Jining Da'an Airport
CN|TNA|Jinan (Licheng) (Jinan Yaoqiang International Airport)
CN|JUZ|Quzhou (Kezheng) (Quzhou Airport)
CN|LYG|Lianyungang Huaguoshan International Airport
CN|LCX|Longyan (Liancheng) (Liancheng Guanzhishan Airport)
CN|HYN|Taizhou (Luqiao) (Taizhou Luqiao Airport)
CN|LYI|Linyi (Hedong) (Linyi Qiyang Airport)
CN|NGB|Ningbo Lishe International Airport
CN|NKG|Nanjing Lukou International Airport
CN|NTG|Nantong (Tongzhou) (Nantong Xingdong International Airport)
CN|HFE|Hefei Xinqiao International Airport
CN|PVG|Shanghai (Pudong) (Shanghai Pudong International Airport)
CN|TAO|Qingdao (Jiaozhou) (Qingdao Jiaodong International Airport)
CN|JJN|Quanzhou Jinjiang International Airport
CN|RIZ|Rizhao (Donggang) (Rizhao Shanzihe Airport)
CN|HIA|Huai'an Lianshui Airport
CN|SQJ|Sanming (Sha) (Sanming Shaxian Airport)
CN|SQD|Shangrao (Hengfeng) (Shangrao Sanqingshan Airport)
CN|SHA|Shanghai (Minhang) (Shanghai Hongqiao International Airport)
CN|TXN|Huangshan Tunxi International Airport
CN|WHA|Wuhu Xuanzhou Airport
CN|WEF|Weifang (Kuiwen) (Weifang Nanyuan Airport)
CN|WEH|Weihai Dashuibo Airport
CN|WUX|Wuxi (Sunan Shuofang International Airport)
CN|WUS|Nanping Wuyishan Airport
CN|WNZ|Wenzhou (Longwan) (Wenzhou Longwan International Airport)
CN|XUZ|Xuzhou Guanyin International Airport
CN|YTY|Yangzhou Taizhou Airport
CN|YIC|Yichun Mingyueshan Airport
CN|YNZ|Yancheng (Tinghu) (Yancheng Nanyang International Airport)
CN|YNT|Yantai Penglai International Airport
CN|YIW|Yiwu/Jinhua (Yiwu Airport)
CN|HSN|Zhoushan Putuoshan International Airport
CN|NGQ|Shiquanhe (Ngari Gunsa Airport)
CN|AVA|Anshun (Xixiu) (Anshun Huangguoshu Airport)
CN|BPX|Qamdo Bangda Airport
CN|BFJ|Bijie Feixiong Airport
CN|CKG|Chongqing Jiangbei International Airport
CN|DZH|Dazhou (Dachuan) (Dazhou Jinya Airport)
CN|DCY|Garze (Daocheng) (Daocheng Yading Airport)
CN|GYS|Guangyuan (Lizhou) (Guangyuan Panlong Airport)
CN|KWE|Guiyang (Nanming) (Guiyang Longdongbao International Airport)
CN|JZH|Ngawa (Songpan) (Jiuzhai Huanglong Airport)
CN|KGT|Garze (Kangding) (Kangding Airport)
CN|KJH|Kaili (Huangping) (Kaili Huangping Airport)
CN|LXA|Shannan (Gonggar) (Lhasa Gonggar International Airport)
CN|LZO|Luzhou (Yunlong) (Luzhou Yunlong Airport)
CN|WMT|Zunyi Maotai Airport
CN|MIG|Mianyang (Fucheng) (Mianyang Nanjiao Airport)
CN|HZH|Liping Airport
CN|LZY|Nyingchi (Mainling) (Nyingchi Mainling Airport)
CN|LPF|Liupanshui (Zhongshan) (Liupanshui Yuezhao Airport)
CN|JIQ|Qianjiang Wulingshan Airport
CN|RKZ|Xigaze (Samzhubze) (Xigaze Peace Airport / Shigatse Air Base)
CN|TCZ|Baoshan (Tengchong) (Tengchong Tuofeng Airport)
CN|TFU|Chengdu (Jianyang) (Chengdu Tianfu International Airport)
CN|TEN|Tongren (Daxing) (Tongren Fenghuang Airport)
CN|CTU|Chengdu (Shuangliu) (Chengdu Shuangliu International Airport)
CN|CQW|Wulong (Chongqing Xiannushan Airport)
CN|XIC|Liangshan (Xichang) (Xichang Qingshan Airport)
CN|YBP|Yibin (Cuiping) (Yibin Wuliangye Airport)
CN|ACX|Xingyi Wanfenglin Airport
CN|PZI|Panzhihua (Renhe) (Panzhihua Bao'anying Airport)
CN|ZYI|Zunyi Xinzhou Airport
CN|AKU|Aksu (Onsu) (Aksu Hongqipo Airport)
CN|AAT|Altay Xuedu Airport
CN|BPL|Bole Alashankou Airport
CN|IQM|Qiemo Yudu Airport
CN|FYN|Fuyun Koktokay Airport
CN|HMI|Hami Airport
CN|KRL|Korla Licheng Airport
CN|KJI|Burqin Kanas Airport
CN|NLT|Xinyuan Nalati Airport
CN|RQA|Ruoqiang Town (Ruoqiang Loulan Airport)
CN|QSZ|Shache Airport
CN|KHG|Kashgar Laining International Airport
CN|TLQ|Turpan Jiaohe Airport
CN|HTN|Hotan Airport
CN|URC|Urumqi Tianshan International Airport
CN|YIN|Ili (Yining / Ghulja) (Ili Yining International Airport)
CN|AOG|Anshan Teng'ao Airport / Anshan Air Base
CN|DBC|Baicheng Chang'an Airport
CN|NBS|Changbaishan Airport
CN|CGQ|Changchun Longjia International Airport
CN|CHG|Shuangta, Chaoyang (Chaoyang Airport)
CN|DDG|Dandong (Zhenxing) (Dandong Langtou International Airport)
CN|DTU|Heihe (Wudalianchi Dedu Airport)
CN|FYJ|Fuyuan Dongji Airport
CN|HRB|Harbin Taiping International Airport
CN|HEK|Heihe Aihui Airport
CN|JGD|Jiagedaqi (Daxing'anling Elunchun Airport)
CN|JMU|Jiamusi Songjiang International Airport
CN|JSJ|Jiansanjiang Shidi Airport
CN|JXA|Jixi Xingkaihu Airport
CN|JNZ|Jinzhou (Linghai) (Jinzhou Bay Airport)
CN|LDS|Yichun Lindu Airport
CN|MDG|Mudanjiang Hailang International Airport
CN|OHE|Mohe Gulian Airport
CN|NDG|Qiqihar Sanjiazi Airport
CN|YSQ|Qian Gorlos Mongol Autonomous County (Songyuan Chaganhu Airport)
CN|DLC|Dalian (Ganjingzi) (Dalian Zhoushuizi International Airport)
CN|TNH|Tonghua Sanyuanpu Airport
CN|SHE|Shenyang Taoxian International Airport
CN|YNJ|Yanji Chaoyangchuan Airport
CN|YKH|Yingkou (Laobian) (Yingkou Lanqi Airport)`;

/** The lines as [name, code, country]. */
export const portLines = (text: string): [string, string, string][] =>
  text.split('\n').map((l) => {
    const [country, code, name] = l.split('|');
    return [name, code, country];
  });
