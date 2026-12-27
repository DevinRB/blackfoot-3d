import type { Building } from '../layers/types';
import type { Mesher } from '../engine/mesher';
import { buildCourthouse } from './courthouse';
import { buildDepot } from './depot';
import { buildFront, DOWNTOWN } from './downtown';
import { buildFairBarn, buildFairEntrance, buildGrandstand } from './fairgrounds';
import { buildHighSchool, buildSixthGradeCenter, buildHawkerFuneralHome, buildStoddardElementary, buildRupesBurgers, buildWhiteEagle, buildAceHardware, buildChapel, buildCityHall, buildPostOffice, buildBinghamHospital, buildMunicipalPool, buildStalkerElem, buildSeniorCenter, buildFireStation, buildKeslersMarket, buildUSBank, buildUSBankDriveThru, buildBestWestern, buildBestWesternPorteCochere, buildSuper8, buildWalmartSupercenter, buildCornerPharmacy, buildParkwayFuel, buildParkwayDriveThru, buildParkwayCantina, buildChristianFellowship, buildPonyExpress, buildParkwayStonePlaza, buildParkwayCoastalGrill, buildMeridianServiceBays, buildKingdomHall, buildHighlandTimberHall, buildBurtos } from './eastside';
import { buildHistoricalMuseum } from './museum';
import { buildHall, buildPavilion, buildShelter, SHELTER_IDS } from './park';

/**
 * Handmade buildings, keyed by the building ID they replace. Add one file per landmark in this folder and
 * register it here. The builder receives the data record, so position, footprint and measured heights stay real.
 */
export interface Handmade { note: string; build(m: Mesher, b: Building, ox: number, oz: number, base: number): void }
export const HANDMADE: Record<string, Handmade> = {
  'osm-w369590781': { note: 'Idaho Potato Museum in the 1913 depot. Track side not seen in any photo', build: buildDepot },
  'osm-w1528360193': { note: 'Jensen Grove pavilion. Roof measured; trusses and piers after a brochure photo', build: buildPavilion },
  'osm-w1487067903': { note: 'Jensen Grove picnic hall. Roof measured; posts and tables inferred', build: buildHall },
  'osm-w1287391972': { note: 'Bingham County Courthouse (501 N Maple). Cast-stone walls, ribbon windows, entry canopy & flagpole from exterior photos', build: buildCourthouse },
  'osm-w369717709': { note: 'Bingham County Historical Museum (190 N Shilling). Basalt lower story, shingled upper story, 4-column porch & balustrade from photos', build: buildHistoricalMuseum },
  'osm-w369580077': { note: 'Eastern Idaho State Fairgrounds main entrance & Fine Arts hall. Cream stucco, twin terracotta entry towers & marquee arch from photos', build: buildFairEntrance },
  'osm-w369580082': { note: 'Eastern Idaho State Fairgrounds Grandstand. Covered bleachers, press box & arena floodlights from photos', build: buildGrandstand },
  'osm-w369580089': { note: 'Eastern Idaho State Fairgrounds Livestock Pavillion. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580090': { note: 'Eastern Idaho State Fairgrounds Harvest Place. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w120480131': { note: 'Blackfoot High School (870 S Fisher). Tan brick campus, Bronco-green steel Student Center portal & courtyard monument from photos', build: buildHighSchool },
  'osm-w444659722': { note: 'Blackfoot Heritage Sixth Grade Center (50 S Shilling). Historic 2-story red-tan brick schoolhouse, stone plinth & pilasters from photos', build: buildSixthGradeCenter },
  'osm-w591894507': { note: 'Hawker Funeral Home (132 S Shilling). Deep red-brown brick rotunda with white classical pediment, cornice & chapel windows from photos', build: buildHawkerFuneralHome },
  'osm-w444659984': { note: "Rupe's Burgers. Retro Blackfoot drive-in with wrap-around turquoise-blue canopy, white steel posts & pole marquee from photos", build: buildRupesBurgers },
  'osm-w444659720': { note: 'White Eagle Drive-Thru (70 SE Main). Red/white/charcoal fuel canopy, forecourt pump islands & drive-thru store from photos', build: buildWhiteEagle },
  'osm-w120480129': { note: 'I.T. Stoddard Elementary (460 York Dr). Mid-century buff brick school, dark teal-green glazed entry portal, curtain-wall wing & flagpole from photos', build: buildStoddardElementary },
  'osm-w1282536082': { note: 'Hardware store (51 S Spruce St). Pale gray stucco, crimson roof fascia, pitched gable entry tower & red/white striped awnings from photos', build: buildAceHardware },
  'osm-w591894496': { note: 'Neighborhood chapel (Clifford St). Red-tan brick, white-columned entry portico, tall chapel windows & tapered white steeple', build: buildChapel },
  'osm-w591894501': { note: 'Neighborhood chapel (Teton Rd). Red-tan brick, white-columned entry portico, tall chapel windows & tapered white steeple', build: buildChapel },
  'osm-w369719252': { note: 'Neighborhood chapel (Highland Dr). Red-tan brick, white-columned entry portico, tall chapel windows & tapered white steeple', build: buildChapel },
  'osm-w1380042125': { note: 'Neighborhood chapel (N 380 W). Red-tan brick, white-columned entry portico, tall chapel windows & tapered white steeple', build: buildChapel },
  'osm-w448205395': { note: 'Blackfoot City Hall & Public Library (157 N Broadway). Cream-sand stucco, terracotta arched fanlight entry pavilion, brick monument sign & flagpole from photos', build: buildCityHall },
  'osm-w448205176': { note: 'United States Post Office – Blackfoot Main (165 W Pacific). 1936 PWA Moderne buff-tan brick, 5-bay colonnade, entry steps & bronze lamps from photos', build: buildPostOffice },
  'osm-w1093146976': { note: 'Bingham Memorial Hospital (98 Poplar). Pale stucco wings, teal ribbed metal canopies, red-brick entrance tower & teal atrium skylight from photos', build: buildBinghamHospital },
  'osm-w120480128': { note: 'Blackfoot Municipal Swimming Pool. Red-brown running-bond brick, concrete coping, glazed entry & natatorium clerestory windows from photos', build: buildMunicipalPool },
  'osm-w1579470837': { note: 'Donald D. Stalker Elementary (991 W Center). Mid-century buff brick, cantilevered white entry canopy, horizontal aluminum sun-louver fins & flagpole from photos', build: buildStalkerElem },
  'osm-w369590785': { note: 'Bingham County Senior Citizens Center (20 E Pacific). Cream lap siding, cedar entry accent, hip roof, glazed entry & flagpole from photos', build: buildSeniorCenter },
  'ms-84eefbd4-c69f': { note: 'Blackfoot Fire Department Station (225 N Ash). Buff brick, dark ribbed metal fascia, 3 apparatus bay doors, crimson FIRE header & hydrant from photos', build: buildFireStation },
  'osm-w1417631606': { note: "Kesler's Market (201 N Meridian). Cream stucco grocery storefront, full-width shopping canopy & retro blue/red/yellow pole marquee sign from photos", build: buildKeslersMarket },
  'osm-w1377900289': { note: 'Downtown bank corner (230 W Bridge). Warm tan-buff ribbed masonry, cantilevered canopy fascia on square columns & dark-bronze vertical curtain-wall bays from photos', build: buildUSBank },
  'osm-w1377900290': { note: 'Downtown bank drive-thru annex (45 S Ash). Matching tan-buff ribbed cantilevered canopy on masonry piers & dark-bronze teller window from photos', build: buildUSBankDriveThru },
  'osm-w620988124': { note: 'Best Western Blackfoot Inn (I-15 / Parkway Dr). Warm-gray lap siding, river-stone wainscot, central lobby & 2-story hotel windows from photos', build: buildBestWestern },
  'osm-w620988123': { note: 'Best Western Blackfoot Inn porte-cochère. Open drive-under gable canopy on river-stone-base white square columns from photos', build: buildBestWesternPorteCochere },
  'osm-w1227149678': { note: 'Super 8 by Wyndham Blackfoot (I-15 / Parkway Dr). Cream-beige lap siding, dark red-brown brick corner pilasters, espresso porte-cochère & 2-story hotel windows from photos', build: buildSuper8 },
  'osm-w369580079': { note: 'Eastern Idaho State Fairgrounds Merchant Square. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580095': { note: 'Eastern Idaho State Fairgrounds Bazaar. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580087': { note: 'Eastern Idaho State Fairgrounds Light Horse Barn. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580091': { note: 'Eastern Idaho State Fairgrounds Hobbies & Crafts Hall. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580085': { note: 'Eastern Idaho State Fairgrounds Needlecraft Hall. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580960': { note: 'Eastern Idaho State Fairgrounds Beef Show Barn. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w1557473147': { note: 'Eastern Idaho State Fairgrounds Rabbit Barn. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w369580081': { note: 'Eastern Idaho State Fairgrounds Swine Barn. Cream/barn-red exhibit hall from photos', build: buildFairBarn },
  'osm-w587470452': { note: 'Walmart Supercenter Blackfoot (565 Jensen Grove Dr). Warm-gray masonry, retail-blue & slate stepped twin entry portals, cantilevered canopies & Garden Center wing (no copied logos)', build: buildWalmartSupercenter },
  'osm-w1377916198': { note: 'Corner Pharmacy (60 S Meridian St). Warm tan-buff stucco & brick wainscot, stepped corner entry tower, dark-green awnings & side drive-thru canopy (no copied logos)', build: buildCornerPharmacy },
  'osm-w1154900082': { note: 'Parkway Dr Travel Center (1243 Parkway Dr). Off-white stucco c-store with cobalt/crimson fascia, cantilevered fuel canopy & 2 pump islands (no copied logos)', build: buildParkwayFuel },
  'osm-w442986594': { note: 'Parkway Dr Modern Drive-Thru (1285 Parkway Dr). Charcoal stucco & warm cedar accent panels, panoramic dining glass, golden-amber reveal & drive-thru canopy (no copied logos)', build: buildParkwayDriveThru },
  'osm-w442986585': { note: 'Parkway Dr Cantina Drive-Thru (1411 Parkway Dr). Cool-gray stucco, stepped slate-purple modern entry tower, corner dining glass & drive-thru canopy (no copied logos)', build: buildParkwayCantina },
  'osm-w369719258': { note: 'Blackfoot Christian Fellowship (800 James St). Cream-sand stucco, river-stone wainscot, cedar-soffit portico & tall vertical sanctuary windows', build: buildChristianFellowship },
  'osm-w1417651302': { note: 'Pony Express Commercial Center. Tan-adobe stucco, galvanized wainscot, terracotta fascia & full-length timber-post boardwalk canopy', build: buildPonyExpress },
  'osm-w1154900083': { note: 'Parkway Dr Commercial Plaza (XII Stones, 1247 Parkway Dr). Limestone-tan stucco, stacked-stone wainscot, timber-beam portico & Parkway windows', build: buildParkwayStonePlaza },
  'osm-w1391516473': { note: 'Parkway Dr Coastal Grill (1368 Parkway Dr). Sand-terracotta stucco, coastal teal reveal, cedar entry portal, corner dining glass & drive-thru awning (no copied logos)', build: buildParkwayCoastalGrill },
  'osm-w1169238992': { note: 'N Meridian Auto Service Center (213 N Meridian St). Off-white masonry, burgundy-crimson fascia, 3 drive-through service bays & glazed waiting room (no copied logos)', build: buildMeridianServiceBays },
  'osm-w369580078': { note: 'Eastern Idaho State Fairgrounds Race Horse Barns. Cream/barn-red exhibit barn from photos', build: buildFairBarn },
  'osm-w369580084': { note: 'Eastern Idaho State Fairgrounds Security Building. Cream/barn-red fairgrounds hall from photos', build: buildFairBarn },
  'osm-w369580093': { note: 'Eastern Idaho State Fairgrounds Beer Garden. Cream/barn-red fairgrounds pavilion from photos', build: buildFairBarn },
  'osm-w369580083': { note: 'Eastern Idaho State Fairgrounds Main Office. Cream/barn-red fairgrounds office from photos', build: buildFairBarn },
  'osm-w369719262': { note: 'Highland Dr Kingdom Hall (1551 Highland Dr). Tan-buff stucco, river-stone wainscot, covered portico on stone-base white columns & tinted windows', build: buildKingdomHall },
  'osm-w1093146451': { note: 'Highland Dr Timber Hall (1462 Highland Dr). Cedar-tan lap siding, stone wainscot, timber-post porch overhang & rhythmic windows', build: buildHighlandTimberHall },
  'osm-w1169238991': { note: "Burto's Neighborhood Shop (920 Market St). Warm brick & cream stucco storefront with burgundy awning & side windows", build: buildBurtos },
};
for (const id of SHELTER_IDS) HANDMADE[id] = { note: 'Jensen Grove shelter. Roof measured; posts and table inferred', build: buildShelter };
for (const [id, d] of Object.entries(DOWNTOWN)) HANDMADE[id] = { note: d.note, build: (...a) => buildFront(d, ...a) };
