# Sources for `data/attractions.json`

Checked by web search on 2026-12-12. A source only backs what is listed in the "Verifies" column. Everything else in the data file is labelled ILLUSTRATIVE (invented or unverified) or SIMULATED (crowd values).

**What we deliberately do not state:** history, founding dates, opening hours, prices, real capacities. Sources disagreed on some of these (e.g. two founding years were given for the zoo), and none of them is needed for the demo.

| ID | Source | Verifies |
|---|---|---|
| S1 | Kerala Tourism — Koyikkal Palace: https://www.keralatourism.org/destination/koyikkal-palaceenedumangad/238 | Name; palace museum in Nedumangad (~18 km from the city) |
| S2 | Wikipedia — Koyikkal Palace: https://en.wikipedia.org/wiki/Koyikkal_Palace (also Incredible India: https://incredibleindia.gov.in/en/kerala/thiruvananthapuram/koyikkal-palace) | Name |
| S3 | Search summaries listing city attractions (Lonely Planet: https://www.lonelyplanet.com/india/kerala/thiruvananthapuram-trivandrum/attractions ; Incredible India travel guide: https://www.incredibleindia.gov.in/en/kerala/thiruvananthapuram/thiruvananthapuram-travel-guide) | Names exist in the city: Kuthiramalika, Sree Chitra Art Gallery, Kanakakkunnu (palace + grounds), Priyadarshini Planetarium |
| S4 | Kerala Tourism — Napier Museum: https://www.keralatourism.org/destination/napier-museum-thiruvananthapuram/327/ | Name |
| S5 | Incredible India — Napier Museum: https://www.incredibleindia.gov.in/en/kerala/thiruvananthapuram/napier-museum | Name; that the art gallery is in the same Museum Compound |
| S6 | Kerala Tourism — Zoological Park: https://www.keralatourism.org/destination/zoological-park-thiruvananthapuram/90/ | Name; location in Museum/Zoo compound |
| S7 | Keralam Museum of History and Heritage (directory): https://50bestmuseums.com/directory/india/Q48727497 | Name; housed at Park View near Napier Museum |
| S8 | Kerala Tourism — Science & Technology Museum: https://www.keralatourism.org/destination/science-technology-museum/227/ | Name; Vikas Bhavan P.O. address area |
| S9 | Wikipedia — Kerala Science and Technology Museum: https://en.wikipedia.org/wiki/Kerala_Science_and_Technology_Museum | Location at PMG Junction |
| S10 | Kerala Tourism article — Priyadarshini Planetarium: https://keralatourism.org/kerala-article/2022/priyadarshini-planetarium-thiruvananthapuram/1159 | Name |
| S11 | Wikipedia — Shankumugham Beach: https://en.wikipedia.org/wiki/Shankumugham_Beach | Name (also spelled Shankumugham); coordinates 8.4811295, 76.9123703 |
| S12 | Kerala Tourism — Veli Tourist Village: https://www.keralatourism.org/destination/veli-tourist-village/232 | Name |
| S13 | Kerala Tourism — Akkulam Tourist Village: https://keralatourism.org/destination/akkulam-tourist-village/7 | Name |


## Facts used in audio scripts (added 2026-12-12; verbatim quotes as fetched)

| ID | Source | Quote used |
|---|---|---|
| S14 | Kerala Tourism — Napier Museum (same page as S4) | "The Napier Museum is home to around 550 exhibits with a significant value in terms of history and archaeology." / "The museum is named after Lord Napier, the then Governor General of Madras…" |
| S15 | Wikipedia — Kanakakkunnu Palace: https://en.wikipedia.org/wiki/Kanakakkunnu_Palace | "It is said to be built by Sree Moolam Thirunal." / "The Indian National Trust for Art and Cultural Heritage (INTACH) has listed this place as a heritage monument." / "Today the palace and its sprawling grounds are the venue for many cultural meetings and programmes." / "…situated in Thiruvananthapuram near the Napier museum" |
| S16 | Kerala Tourism — Zoological Park (same page as S6) | "Spread over 30 acres of land this is one of the largest such zoos in India." / "Currently, the Zoo is home to 1025 different animals from 98 species." / "There are 93 species of birds including migratory ones." |

**Audio scripts (rewritten 2026-12-14):** the four stop scripts in `data/walks.json` are second-person storytelling, 60–80 words each. Every factual claim comes from the quotes above: stop 1 from S14, stop 2 from S6 + S16, stop 3 from S5, stop 4 from S15. The rest is invitation only ("look up", "choose one exhibit"), not a claim. Still SOURCED_DRAFT until a person reviews them.

**Conflicts found (so not used):** Napier Museum dates: Kerala Tourism Napier page says opened to the public in 1857 (rebuilt museum opened 1880). The Zoo page says the museum was "originally built in 1855". Incredible India's Napier page returned no verbatim text, so its claims (architect, stained glass, towers) are UNVERIFIED. Kerala Tourism's "Sree Chithra Enclave" page describes a different museum from Sree Chitra Art Gallery.

## Coordinates (read 2026-12-13; only these are drawn on the tile map)

Read from Wikipedia (article coordinate) or OpenStreetMap (Nominatim search result for the named feature). Nominatim points for parks and beaches are the feature's centre, not an entrance.

| ID | Place | Lat, lng | Source |
|---|---|---|---|
| S17 | Koyikkal Palace | 8.6091941, 77.0029277 | OSM way 390008788 (tourism=museum), via https://nominatim.openstreetmap.org/search?format=json&q=Koyikkal%20Palace%20Nedumangad |
| S18 | Napier Museum | 8.5089308, 76.9551433 | OSM way 28188229 (tourism=museum), via Nominatim "Napier Museum Thiruvananthapuram" |
| S19 | Sree Chitra Art Gallery | 8.5110537, 76.9551261 | OSM node 4678591093 (tourism=museum, spelled "Sree Chithra"), via Nominatim. Inside the Museum compound |
| S20 | Thiruvananthapuram Zoo | 8.512, 76.955 | Wikipedia https://en.wikipedia.org/wiki/Thiruvananthapuram_Zoo |
| S21 | Keralam Museum of History and Heritage | 8.50818, 76.95381 | Wikipedia https://en.wikipedia.org/wiki/Keralam_-_Museum_of_History_and_Heritage |
| S22 | Kanakakkunnu Palace | 8.510663, 76.958123 | Wikipedia https://en.wikipedia.org/wiki/Kanakakkunnu_Palace |
| S23 | Kerala Science and Technology Museum | 8.509978, 76.94607 | Wikipedia https://en.wikipedia.org/wiki/Kerala_Science_and_Technology_Museum |
| S24 | Shankumugham Beach | 8.4829468, 76.9082380 | OSM way 396851511 (natural=beach), via Nominatim. S11 (Wikipedia) gives 8.4811295, 76.9123703, about 500 m away |
| S25 | Veli Tourist Village | 8.5104891, 76.8902341 | OSM relation 15101323 (leisure=park), via Nominatim |
| S26 | Akkulam Tourist Village | 8.5219293, 76.9063164 | OSM way 401389954 (leisure=park), via Nominatim |

**Location not verified** (listed under the map, never drawn on it):
- **Kuthiramalika Palace Museum:** no Wikipedia article at that title; OSM search only matched a differently named feature ("Maharaja Swathi Thirunal's Palace"), so not used.
- **Priyadarshini Planetarium:** its Wikipedia title redirects to the Science and Technology Museum, so that coordinate belongs to the museum, not the planetarium.

OSM data © OpenStreetMap contributors, ODbL.

## Excluded on purpose
- **Places of worship** (e.g. Sree Padmanabhaswamy Temple, removed 2026-12-12). They have their own entry rules, so we don't issue tickets for them, show crowd data, or make any claims about them. A test enforces this.
- **Natural History Museum** (Museum Compound): one source (Lonely Planet) said it was closed for renovation, so we left it out.

## Unverified (labelled ILLUSTRATIVE in the data)
- Coordinates for Kuthiramalika Palace Museum and Priyadarshini Planetarium (rough estimates; see "Location not verified" above).
- All `capacity` values (invented to drive the crowd model).

## Photos (bundled in apps/shell/assets/photos, never hotlinked)
Downloaded 2026-12-12 as the 1920 px versions Commons serves. Author and licence were checked on each file page. Credited in the app's Home footer and in the hero.

| File in repo | Commons file page | Author | Licence |
|---|---|---|---|
| napier-museum.jpg | https://commons.wikimedia.org/wiki/File:Napier_museum_thiruvananthapuram_evening_view.jpg | Navaneeth Krishnan S (own work) | CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0 |
| kanakakkunnu-palace.jpg | https://commons.wikimedia.org/wiki/File:Kanakakkunnu_Palace_Tvm.jpg | Abhijith VG (own work) | CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0 |

Change made: resized only (by Commons). Share-alike applies to the photos themselves, not to the app code.

## Photo candidates (2026-12-13): NOT downloaded, awaiting approval
Found through the Wikimedia Commons API (file-page metadata: author, licence, size, description, categories), read 2026-12-13.
Only CC0 / CC BY / CC BY-SA. Already skipped from the metadata: interiors and exhibits, people or crowds named in the title or
description, temple-related files (e.g. "Sanghumukham Chakratheerthakulam", "24 kal Mandapam"), sculptures, night shots, files
under 1200 px wide, and any file whose licence was not one of the three. Every image here has been checked from metadata only, not by eye.

**Still to check before download (needs your OK to view small previews):** identifiable people, watermarks, and whether a
place of worship is prominently in frame. Specific risks:
- Kuthiramalika (P5–P7) stands right next to Sree Padmanabhaswamy Temple. Any frame that shows the temple is dropped.
- Beach and Veli photos (P23–P29) may show visitors.
- P21's description says "Kerala Science and Technology Museum" although its title says planetarium.
- P29 came to Commons from Unsplash; the licence shown is the one stated on Commons (CC0).
- The descriptions of P5, P7, P15, P16 and P22 don't say which view they show.

**koyikkal-palace**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P1 | https://commons.wikimedia.org/wiki/File:Koyikkal_palace-Front-Perspective.jpg | Abhilashwrites | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 2560x1920 | Koyikkal Palace is located at Nedumangad 18 km from Trivandrum, on the way to Ponmudi and Courtallam waterfalls. |
| P2 | https://commons.wikimedia.org/wiki/File:Koyikkal_palace-Front.jpg | Abhilashwrites | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 2560x1920 | Koyikkal Palace is located at Nedumangad 18 km from Trivandrum, on the way to Ponmudi and Courtallam waterfalls. |
| P3 | https://commons.wikimedia.org/wiki/File:Exterior_of_Koyikkal_Palace_Museum_Nedumangad_01.jpg | Athulvis | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4000x3000 | Exterior of Koyikkal Palace Museum Nedumangad |
| P4 | https://commons.wikimedia.org/wiki/File:Koyikkal_Palace_Nedumangadu.JPG | Ranjithsiji | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 4320x3240 | Koyikkal_Palace_Nedumangadu |

**kuthiramalika-palace-museum**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P5 | https://commons.wikimedia.org/wiki/File:Kuthira_malika.JPG | Kiran Gopi | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 4608x3456 | Template:WKuthira Malika |
| P6 | https://commons.wikimedia.org/wiki/File:Kuthira_malika,_thiruvananthapuram.jpg | Ramjchandran | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 2048x1536 | kuthira malika |
| P7 | https://commons.wikimedia.org/wiki/File:Kuthira_malika_tvm.jpg | Diaspora dept | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 3516x1320 | Museum |

**napier-museum**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P8 | https://commons.wikimedia.org/wiki/File:Napier_museum.jpg | Rahulrnath001 | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 3060x4080 | front view of main building of Napier museum. |
| P9 | https://commons.wikimedia.org/wiki/File:The_Gothic_Roofs_of_Napier_Museum.jpg | Dipshikha Sinha | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4000x3000 | Established in 1857 and re-designed in 1880, this building is exemplary of Indo-Saracenic architectural style. |
| P10 | https://commons.wikimedia.org/wiki/File:The_Napier_Museum_of_Thiruvananthapuram,_Kerala_01.jpg | Shagil Kannur | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 5567x3132 | This image was uploaded as part of Wiki Loves Monuments 2023. |
| P11 | https://commons.wikimedia.org/wiki/File:Napier_Museum_front_view.jpg | BHAVAPRIYA J U | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 2250x4000 | Napier Museum |

**sree-chitra-art-gallery**

No candidate: no open-licence photo of this gallery found on Commons (searched "Sree Chitra Art Gallery", "Sree Chithra Art Gallery building", "Chitralayam art gallery Thiruvananthapuram"). The app shows an illustration.


**thiruvananthapuram-zoo**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P12 | https://commons.wikimedia.org/wiki/File:Thiruvananthapuram_Zoo_Entrance_-_%E0%B4%A4%E0%B4%BF%E0%B4%B0%E0%B4%BF%E0%B4%B5%E0%B4%A8%E0%B4%A8%E0%B5%8D%E0%B4%A4%E0%B4%AA%E0%B5%81%E0%B4%B0%E0%B4%82_%E0%B4%AE%E0%B5%83%E0%B4%97%E0%B4%B6%E0%B4%BE%E0%B4%B2_%E0%B4%AA%E0%B5%8D%E0%B4%B0%E0%B4%B5%E0%B5%87%E0%B4%B6%E0%B4%A8%E0%B4%95%E0%B4%B5%E0%B4%BE%E0%B4%9F%E0%B4%82.JPG | Shijan Kaakkara | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 3648x2736 | Thiruvananthapuram Zoo Entrance - തിരിവനന്തപുരം മൃഗശാല പ്രവേശനകവാടം |
| P13 | https://commons.wikimedia.org/wiki/File:British_Colonial_Architecture_on_Zoo_Grounds_-_Trivandrum_-_Kerala_-_India_02.JPG | Adam Jones Adam63 | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 3072x2304 | Indo-Saracenic Revival Decorated wall - British colonial architecture on zoo grounds in Trivandrum (Thiruvananthapuram), Kerala, India. August 2008. |
| P14 | https://commons.wikimedia.org/wiki/File:Thiruvananthapuram_Zoo_01.jpg | Ganesh Mohan T | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 3000x4000 | Thiruvananthapuram Zoological Park, Thiruvananthapuram. |

**keralam-museum-history-heritage**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P15 | https://commons.wikimedia.org/wiki/File:Keralam_-_Museum_of_History_and_Heritage.jpeg | Akhilan | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4160x3120 | Keralam Museum of History and Heritage, Park view, Thiruvananthapuram, 695033 |
| P16 | https://commons.wikimedia.org/wiki/File:Keralam_-_Museum_of_History_and_Heritage_TVM.jpg | Shajinss | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4000x2256 | Keralam - Museum of History and Heritage (museum in India) |

**kanakakkunnu-palace**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P17 | https://commons.wikimedia.org/wiki/File:Kanakakkunnu_Palace_Thiruvananthapuram_Kerala_DSC00222.JPG | Ranjithsiji | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4320x3240 | Kanakakkunnu Palace Thiruvananthapuram Kerala |
| P18 | https://commons.wikimedia.org/wiki/File:Kanakakkunnu_Palace_Thiruvananthapuram_Kerala_DSC00225.JPG | Ranjithsiji | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4320x3240 | Kanakakkunnu Palace Thiruvananthapuram Kerala |
| P19 | https://commons.wikimedia.org/wiki/File:Kanakakkunnu_Palace.jpg | Sajiv Vijay | CC BY 2.0 (https://creativecommons.org/licenses/by/2.0) | 1200x900 | Kanakakkunnu Palace |

**kerala-science-technology-museum**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P20 | https://commons.wikimedia.org/wiki/File:Kerala_Science_and_Technology_Museum.jpg | Sanu N | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4808x3056 | Kerala Science and Technology Museum is an autonomous institution established by Government of Kerala, India, in 1984, as a center for popularisation of science |

**priyadarshini-planetarium**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P21 | https://commons.wikimedia.org/wiki/File:Priyadarsini_Planetarium,_Thiruvananthapuram.jpeg | Akhilan | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 4160x3120 | Kerala Science and Technology Museum |
| P22 | https://commons.wikimedia.org/wiki/File:Planetorium_thiruvananthapuram.jpg | Vijayakumarblathur | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 3072x2304 | planetorium thiruvananthapuram |

**shanghumukham-beach**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P23 | https://commons.wikimedia.org/wiki/File:Shankumugham_beach.JPG | Aravind Sivaraj | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 4608x3456 | Shanghumugham Beach. |
| P24 | https://commons.wikimedia.org/wiki/File:Shankumugham_Beach.jpeg | Navaneeth Krishnan S | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 3264x1836 | Shankumugham Beach, Thiruvananthapuram |
| P25 | https://commons.wikimedia.org/wiki/File:Shangumugam_5.jpg | Shishirdasika | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 2000x3000 | Shankumukham Beach, Thiruvananthapuram, Kerala, India |

**veli-tourist-village**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P26 | https://commons.wikimedia.org/wiki/File:Veli-Tourist-Village-Floating-Bridge.JPG | Navaneeth Krishnan S | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 2304x3072 | Floating Bridge at Veli Tourist Village |
| P27 | https://commons.wikimedia.org/wiki/File:Veli_Tourist_Village_1.jpg | MatthewsM2 | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 8000x6000 | Veli Tourist Village |
| P28 | https://commons.wikimedia.org/wiki/File:Meeting_point_of_Veli_Lake_and_the_Arabian_Sea.jpg | Aravind Sivaraj | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) | 2048x1536 | Junction of the Laccadive Sea and Veli Lake. |
| P29 | https://commons.wikimedia.org/wiki/File:Boat_In_A_Bog_(Unsplash).jpg | Praveesh Palakeel praveesh | CC0 (http://creativecommons.org/publicdomain/zero/1.0/deed.en) | 6016x4000 | Veli Lake and Tourist Village, Thiruvananthapuram, India |

**akkulam-tourist-village**

| # | Commons file page | Author (as on page) | Licence | Size | What it shows (Commons description, verbatim) |
|---|---|---|---|---|---|
| P30 | https://commons.wikimedia.org/wiki/File:Akkulam.jpg | Mohan K | CC BY-SA 2.0 (https://creativecommons.org/licenses/by-sa/2.0) | 1600x1200 | Akkulam, a tourist village in Thiruvananthapuram district of Kerala state, south India. |
| P31 | https://commons.wikimedia.org/wiki/File:Aakulam.JPG | Binoyjsdk | CC BY 3.0 (https://creativecommons.org/licenses/by/3.0) | 3648x2736 | A view of Aakulam lake in Thiruvananthapuram city, Kerala, India. |
| P32 | https://commons.wikimedia.org/wiki/File:Akkulam.Lake.jpg | Anand Anil | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0) | 5184x3456 | Akkulam Lake, Trivandrum, Kerala, India |

The 2 photos already bundled (napier-museum.jpg, kanakakkunnu-palace.jpg) stay as they are.

## Style / theme tags (verified 2026-12-13; only these are shown in the app)
Each tag needs a quote from a listed source. Tags without one are not shown.

| Source | Page | Quote (verbatim as fetched) | Tag(s) it supports |
|---|---|---|---|
| S2 | Wikipedia, Koyikkal Palace | "The palace is a double storied building and built in the traditional architectural style of Kerala." | Koyikkal: Traditional Kerala, Palace |
| S27 | Wikipedia, Napier Museum: https://en.wikipedia.org/wiki/Napier_Museum | "The Indo-Saracenic structure lacks an air conditioning system." | Napier Museum: Indo-Saracenic |
| S28 | Wikipedia, Kuthiramalika: https://en.wikipedia.org/wiki/Kuthiramalika | "Built in the 1840s, Kuthiramalika is an example of traditional Kerala architecture…" | Kuthiramalika: Traditional Kerala, Palace |
| S29 | Wikipedia, Sree Chitra Art Gallery: https://en.wikipedia.org/wiki/Sree_Chitra_Art_Gallery | "Sree Chitra Art Gallery is an art gallery in Thiruvananthapuram, India, established in 1935." | Art gallery |
| S30 | Wikipedia, Thiruvananthapuram Zoo: https://en.wikipedia.org/wiki/Thiruvananthapuram_Zoo | "It occupies 55 acres (22 ha) of woodland, lakes, and lawns." | Zoo: Green spaces |
| S7 / S21 | Keralam – Museum of History and Heritage (directory; Wikipedia) | Name: "Museum of History and Heritage" | History museum |
| S15 | Wikipedia, Kanakakkunnu Palace | "…Kanakakunnu Palace is one of the last architectural vestiges of the colonial era." | Kanakakkunnu: Colonial era, Palace |
| S9 | Wikipedia, Kerala Science and Technology Museum | "…a center for popularisation of science…" / "The Priyadarsini Planetarium is attached to the museum, functioning since 1994." | Science museum and Planetarium: Science |
| S11 | Wikipedia, Shankumugham Beach | "Shankumugham Beach is a beach in Thiruvananthapuram district of Kerala, south India." | Beach & sea |
| S12 | Kerala Tourism, Veli | "Located where the Veli Lake meets the Arabian Sea…" / "The village offers you the best of different worlds - the backwaters, beach and gardens." / "The children's park has everything a child can wish for…" | Veli: Lake & backwaters, Beach & sea, Children's park |
| S13 | Kerala Tourism, Akkulam | "…the Akkulam Lake shimmering in the golden hues of the sun welcomes you." / "…seafood options cooked with the freshest catch from the backwaters…" / page filed under "Children's Park" | Akkulam: Lake & backwaters, Children's park |

Not used: "indoor" and "outdoor". No source states them directly, so they would be our own guess.

### Visual check of 480 px previews (2026-12-13; previews kept outside the repo)
Keep: P1, P2, P4, P9, P10, P11, P13, P15, P16, P17, P18, P19, P20, P21, P23, P24, P25, P26, P27, P28, P29, P30, P31, P32
(no watermarks seen; people only as tiny, unidentifiable figures in P2, P24, P28).
Reject: P3 (statue, not the building), P5 (street scene with people), P6 (can't tell which building),
P7 (Padmatheertham temple tank in frame), P8 (Napier already has 4), P12 (identifiable people),
P14 (a sign, not the building), P22 (identifiable people). Kuthiramalika is left with no photo, so it shows an illustration.

### Bundled 2026-12-13 (24 approved photos)
The 24 "Keep" candidates are bundled in `apps/shell/assets/photos/<place>-<n>.jpg`. They came from Commons' own
renders and were re-encoded to max 1400 px on the long side at JPEG quality 80. The two older photos
(napier-museum.jpg, kanakakkunnu-palace.jpg) were re-encoded the same way. Folder total 7.3 MB. Each file's author, licence
and page link are in `apps/shell/src/photos.ts`, copied from the API metadata above. Change made: resized and re-compressed only.
