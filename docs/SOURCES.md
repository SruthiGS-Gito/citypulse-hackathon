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

**Conflicts found (so not used):** Napier Museum dates: Kerala Tourism Napier page says opened to the public in 1857 (rebuilt museum opened 1880). The Zoo page says the museum was "originally built in 1855". Incredible India's Napier page returned no verbatim text, so its claims (architect, stained glass, towers) are UNVERIFIED. Kerala Tourism's "Sree Chithra Enclave" page describes a different museum from Sree Chitra Art Gallery.

## Excluded on purpose
- **Places of worship** (e.g. Sree Padmanabhaswamy Temple, removed 2026-12-12). They have their own entry rules, so we don't issue tickets for them, show crowd data, or make any claims about them. A test enforces this.
- **Natural History Museum** (Museum Compound): one source (Lonely Planet) said it was closed for renovation, so we left it out.

## Unverified (labelled ILLUSTRATIVE in the data)
- Coordinates for 11 of the 12 places (only Shanghumukham Beach is sourced). These are rough estimates from general knowledge of the city layout and could be off by a few hundred metres. Before the demo, replace them with values read from OpenStreetMap.
- All `capacity` values (invented to drive the crowd model).
