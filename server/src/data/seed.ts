import type { JournalPost, SurveyStep, Territory, WornQuote } from "../types.js";

export const TERRITORIES: Territory[] = [
  {
    id: "malabar-salt",
    slug: "malabar-salt",
    name: "Malabar Salt",
    terrain_type: "Coastal",
    one_liner: "Wet laterite cliffs, crushed sea fennel, and rain-cooled vetiver root.",
    story:
      "Distilled from the hour before the southwest monsoon breaks over the Konkan shoreline. Salt crust dries on warm red basalt while wild coastal fennel and crushed curry leaf sharpen the humid air, settling into an earthy anchor of aged khaki vetiver.",
    perfumer_note:
      "We held the saline accord below 8% so the mineral skin of the coastline reads as damp stone rather than synthetic marine spray.",
    coordinates: "15.4909° N · 73.8278° E",
    elevation_range: "12m – 340m",
    concentration: "32% Extrait",
    batch_number: "MS-014",
    maceration_weeks: 14,
    harvest_season: "Late May Harvest",
    topo_seed: 104,
    image_key: "malabar-salt",
    price_50ml_cents: 19500,
    price_100ml_cents: 29000,
    price_sample_cents: 3800,
    top_notes: [
      { name: "Sea Fennel", percentage: 18, origin: "Konkan Coast" },
      { name: "Green Bergamot", percentage: 12, origin: "Calabria" },
      { name: "Crushed Salt", percentage: 8, origin: "Rann Pan" },
    ],
    heart_notes: [
      { name: "Wet Laterite Accord", percentage: 16, origin: "Western Ghats" },
      { name: "Cypress Needle", percentage: 11, origin: "Nilgiris" },
      { name: "Black Pepper CO2", percentage: 7, origin: "Wayanad" },
    ],
    base_notes: [
      { name: "Khus Vetiver Root", percentage: 15, origin: "Kannauj" },
      { name: "Driftwood Cedar", percentage: 8, origin: "Malabar" },
      { name: "White Ambergris", percentage: 5, origin: "Botanical Lab" },
    ],
    sort_order: 1,
  },
  {
    id: "deccan-cedar",
    slug: "deccan-cedar",
    name: "Deccan Cedar",
    terrain_type: "Woodland",
    one_liner: "High-plateau dry cedarwood, toasted cardamom husk, and mountain cypress.",
    story:
      "A study in elevation and dry heat across the Sahyadri ridge at dusk. Sun-cured Himalayan cedar shavings meet green-black cardamom pods cracked over iron, softening slowly into resinous labdanum and smoked birch.",
    perfumer_note:
      "Macerated fourteen weeks in dark stoneware to round the resinous edge of Atlas and Himalayan cedar without sweetening the dry-down.",
    coordinates: "18.5204° N · 73.8567° E",
    elevation_range: "560m – 1120m",
    concentration: "30% Extrait",
    batch_number: "DC-021",
    maceration_weeks: 16,
    harvest_season: "Autumn Plateau Cut",
    topo_seed: 218,
    image_key: "deccan-cedar",
    price_50ml_cents: 21000,
    price_100ml_cents: 31000,
    price_sample_cents: 3800,
    top_notes: [
      { name: "Black Cardamom", percentage: 14, origin: "Sikkim" },
      { name: "Dry Juniper Berry", percentage: 10, origin: "Himalaya" },
      { name: "Bitter Grapefruit Peel", percentage: 8, origin: "Nagpur" },
    ],
    heart_notes: [
      { name: "Himalayan Cedarwood", percentage: 22, origin: "Himachal" },
      { name: "Crushed Cypress", percentage: 12, origin: "Sahyadri" },
      { name: "Clary Sage Leaf", percentage: 6, origin: "Kashmir" },
    ],
    base_notes: [
      { name: "Cistus Labdanum", percentage: 13, origin: "Andalusia" },
      { name: "Smoked Birch Tar", percentage: 9, origin: "Nordic Kiln" },
      { name: "Dry Oakmoss", percentage: 6, origin: "Low-Atranol" },
    ],
    sort_order: 2,
  },
  {
    id: "basalt-rain",
    slug: "basalt-rain",
    name: "Basalt Rain",
    terrain_type: "Mineral",
    one_liner: "First petrichor on dark volcanic rock, cold orris butter, and limestone.",
    story:
      "Mapped from the sheer basalt escarpments of Mahabaleshwar during the first week of June. Cold geosmin rises off sun-heated volcanic stone, suspended in powdery three-year-aged iris pallida and quiet mineral musk.",
    perfumer_note:
      "Traditional mitti attar forms the geological spine here—earth baked in clay kilns and co-distilled into sandalwood oil, stripped of any nostalgic sweetness.",
    coordinates: "17.9237° N · 73.6586° E",
    elevation_range: "820m – 1438m",
    concentration: "34% Extrait",
    batch_number: "BR-009",
    maceration_weeks: 18,
    harvest_season: "First Monsoon Draw",
    topo_seed: 347,
    image_key: "basalt-rain",
    price_50ml_cents: 22500,
    price_100ml_cents: 33000,
    price_sample_cents: 4000,
    top_notes: [
      { name: "Cold Rain Geosmin", percentage: 15, origin: "Kannauj Mitti" },
      { name: "Angelica Root", percentage: 11, origin: "Belgium" },
      { name: "Galbanum Sap", percentage: 7, origin: "Iran" },
    ],
    heart_notes: [
      { name: "Iris Pallida Butter", percentage: 19, origin: "Florence" },
      { name: "Volcanic Basalt Mineral", percentage: 14, origin: "Deccan Traps" },
      { name: "Violet Leaf Absolute", percentage: 8, origin: "Egypt" },
    ],
    base_notes: [
      { name: "Mysore Sandalwood", percentage: 12, origin: "Plantation" },
      { name: "Ambroxide Crystal", percentage: 9, origin: "Atelier" },
      { name: "Pale Vetiver", percentage: 5, origin: "Haiti" },
    ],
    sort_order: 3,
  },
  {
    id: "coorg-neroli",
    slug: "coorg-neroli",
    name: "Coorg Neroli",
    terrain_type: "Floral",
    one_liner: "Highland mist, snapped bitter-orange stem, wild jasmine bud, and moss.",
    story:
      "An unsentimental botanical study of shade-grown Kodagu orchards at 6 a.m. Rather than honeyed white petals, we distilled the whole bruised branch—sharp green petitgrain, damp leaf vein, unopen jasmine bud, and cool hillside lichen.",
    perfumer_note:
      "Steam-distilled within four hours of picking so the green, slightly bitter stem stays present through the sixth hour on skin.",
    coordinates: "12.4244° N · 75.7382° E",
    elevation_range: "900m – 1525m",
    concentration: "28% Extrait",
    batch_number: "CN-017",
    maceration_weeks: 12,
    harvest_season: "March Blossom Pick",
    topo_seed: 462,
    image_key: "coorg-neroli",
    price_50ml_cents: 19000,
    price_100ml_cents: 28500,
    price_sample_cents: 3600,
    top_notes: [
      { name: "Bitter Orange Petitgrain", percentage: 20, origin: "Coorg" },
      { name: "Green Mandarin Zest", percentage: 11, origin: "Kodagu" },
      { name: "Crushed Coriander Seed", percentage: 7, origin: "Rajasthan" },
    ],
    heart_notes: [
      { name: "Neroli Blossom", percentage: 18, origin: "Coorg Estate" },
      { name: "Unopened Jasmine Bud", percentage: 12, origin: "Madurai" },
      { name: "White Tea Leaf", percentage: 8, origin: "Nilgiris" },
    ],
    base_notes: [
      { name: "Hillside Lichen", percentage: 10, origin: "Western Ghats" },
      { name: "Ambrette Seed", percentage: 9, origin: "Ecuador" },
      { name: "Blonde Cedar", percentage: 5, origin: "Virginia" },
    ],
    sort_order: 4,
  },
  {
    id: "kutch-silt",
    slug: "kutch-silt",
    name: "Kutch Silt",
    terrain_type: "Mineral",
    one_liner: "Sun-baked salt flat wind, Omani frankincense, dried immortelle, and clay.",
    story:
      "Drawn from the luminous, wind-scoured horizon of the Rann of Kutch in winter. Dry mineral dust and warm clay meet silver-green frankincense tears, papery immortelle flower, and skin-warm ambrette.",
    perfumer_note:
      "Our highest concentration at 35% extrait. It sits close to the body like sun-warmed linen, revealing dry resinous strata over ten hours.",
    coordinates: "23.7337° N · 69.8597° E",
    elevation_range: "4m – 180m",
    concentration: "35% Extrait",
    batch_number: "KS-011",
    maceration_weeks: 20,
    harvest_season: "Winter Salt Harvest",
    topo_seed: 589,
    image_key: "kutch-silt",
    price_50ml_cents: 24000,
    price_100ml_cents: 35000,
    price_sample_cents: 4200,
    top_notes: [
      { name: "Silver Frankincense", percentage: 17, origin: "Dhofar" },
      { name: "Pink Peppercorn", percentage: 9, origin: "Reunion" },
      { name: "Dry Cumin Seed", percentage: 6, origin: "Gujarat" },
    ],
    heart_notes: [
      { name: "Baked Clay Accord", percentage: 16, origin: "Kutch" },
      { name: "Dried Immortelle", percentage: 14, origin: "Corsica" },
      { name: "Papyrus Reed", percentage: 9, origin: "Nile Delta" },
    ],
    base_notes: [
      { name: "Ambrette Musk Seed", percentage: 14, origin: "Peru" },
      { name: "Myrrh Resinoid", percentage: 9, origin: "Somalia" },
      { name: "Guaiac Wood", percentage: 6, origin: "Paraguay" },
    ],
    sort_order: 5,
  },
];

export const JOURNAL_POSTS: JournalPost[] = [
  {
    id: "monsoon-vetiver-elevation",
    slug: "monsoon-vetiver-elevation",
    title: "On Rain-Washed Vetiver & Red Laterite",
    subtitle: "Field measurements from the Konkan escarpment prior to the June break.",
    category: "FIELD NOTE 01",
    reading_time_minutes: 5,
    published_date: "2026-06-14",
    coordinates: "15.4909° N · 73.8278° E",
    image_key: "journal-monsoon",
    excerpt:
      "Why coastal vetiver harvested from iron-rich laterite soil carries a dry, mineral salinity impossible to replicate in alluvial plains.",
    pull_quote:
      "A fragrance should behave like weather moving across topography—never a static wall of sweetness, always shifting with altitude and skin temperature.",
    body_paragraphs: [
      "In late May along the Konkan ridge, the barometric pressure drops three days before the first rain arrives. Iron-rich red laterite cools at dusk, releasing a metallic, dry vapour that local distillers recognize before a single cloud forms offshore.",
      "When we began mapping Malabar Salt, our first fourteen trials leaned too heavily on conventional marine synthetics. On paper they read clean; on skin they flattened into laundry ozone within twenty minutes. We discarded the entire line of trials and returned to field specimens.",
      "The turning point came from co-distilling washed khus roots with dried coastal fennel stems harvested two hundred meters above the tide line. The root contributed damp earth without mud; the fennel introduced a crisp, bitter-green contour that held steady in high humidity.",
      "Each batch of Malabar Salt rests fourteen weeks in unglazed ceramic before filtration. The result wears like linen left outdoors on a stone balustrade as the monsoon turns inland.",
    ],
    sort_order: 1,
  },
  {
    id: "geology-of-petrichor",
    slug: "geology-of-petrichor",
    title: "The Geology of Petrichor",
    subtitle: "Co-distilling sun-baked volcanic clay and three-year Florentine orris butter.",
    category: "FIELD NOTE 02",
    reading_time_minutes: 6,
    published_date: "2026-08-03",
    coordinates: "17.9237° N · 73.6586° E",
    image_key: "journal-basalt",
    excerpt:
      "How traditional Kannauj mitti distillation inspired the mineral strata inside Basalt Rain.",
    pull_quote:
      "Stone has no scent of its own until water wakes the trapped oils of lichen, dust, and clay resting in its pores.",
    body_paragraphs: [
      "Geological strata tell time in compression. Perfumery tells time in evaporation. Placing the two frameworks side by side gave us our structural vocabulary: top notes as exposed atmosphere, heart notes as topsoil and vegetation, base notes as bedrock.",
      "In Kannauj, copper deg stills have captured the smell of baked earth for centuries by firing discs of river clay in the sun and distilling their vapour directly into sandalwood. For Basalt Rain, we worked with volcanic silt collected along the Mahabaleshwar plateau.",
      "Paired with iris pallida aged thirty-six months until its irones turn cool and architectural, the mitti accord loses its sweet nostalgia and takes on the austere temperature of wet basalt after a cloudburst.",
      "Wear it in dry winter air and the limestone and angelica dominate; wear it in rain and the dark mineral heart rises immediately to the surface.",
    ],
    sort_order: 2,
  },
  {
    id: "slow-maceration-stoneware",
    slug: "slow-maceration-stoneware",
    title: "Sixteen Weeks in the Dark",
    subtitle: "Why we rest every small-batch extrait in numbered vessels before bottling.",
    category: "ATELIER LOG 03",
    reading_time_minutes: 4,
    published_date: "2026-10-19",
    coordinates: "18.5204° N · 73.8567° E",
    image_key: "journal-maceration",
    excerpt:
      "Inside our Pune compounding room: hand-numbered batches, cold filtration, and the patience required at 30%+ concentration.",
    pull_quote:
      "High concentration is not about volume or projection; it is about slowing the speed at which a landscape unfolds.",
    body_paragraphs: [
      "Most contemporary fragrances are compounded, chilled for forty-eight hours, and bottled for immediate shipment. At high extrait concentrations between 28% and 35%, haste leaves seams visible between natural resins and volatile citrus.",
      "In our Pune studio, every batch is mixed by weight in twenty-liter lots, logged by harvest season, and rested between twelve and twenty weeks in dark vessels held at 14°C. No dyes, no UV stabilizers, no synthetic fixatives designed to shout across a room.",
      "Week by week, we draw two-milliliter survey vials and blot them beside the previous batch. Around week twelve, the sharp edges between cedarwood, cardamom, and oakmoss dissolve into a single continuous terrain.",
      "When a bottle leaves the atelier with its typed batch stamp, it carries the exact calendar of its resting period.",
    ],
    sort_order: 3,
  },
];

export const WORN_QUOTES: WornQuote[] = [
  {
    id: "quote-1",
    quote:
      "It smells like stepping onto a stone verandah just as the first June rain hits warm iron.",
    wearer_name: "Meera Deshmukh",
    wearer_role: "Architect, Mumbai",
    territory_slug: "basalt-rain",
    territory_name: "Basalt Rain",
    sort_order: 1,
  },
  {
    id: "quote-2",
    quote:
      "Dry, architectural cedar without a trace of sugar. It stays in my wool coat for four days.",
    wearer_name: "Henrik Lindqvist",
    wearer_role: "Bookbinder, Copenhagen",
    territory_slug: "deccan-cedar",
    territory_name: "Deccan Cedar",
    sort_order: 2,
  },
  {
    id: "quote-3",
    quote:
      "Finally a neroli that remembers the snapped green stem and damp shade rather than pastry.",
    wearer_name: "Ananya Rao",
    wearer_role: "Botanical Illustrator, Bengaluru",
    territory_slug: "coorg-neroli",
    territory_name: "Coorg Neroli",
    sort_order: 3,
  },
  {
    id: "quote-4",
    quote:
      "Quiet enough for a ceramic studio, yet strangers keep asking what mineral air follows me.",
    wearer_name: "Kenji Takahashi",
    wearer_role: "Ceramicist, Kyoto",
    territory_slug: "kutch-silt",
    territory_name: "Kutch Silt",
    sort_order: 4,
  },
  {
    id: "quote-5",
    quote:
      "Salt, wet laterite, and khus root—it carries the entire Konkan coastline in two sprays.",
    wearer_name: "Devika Kulkarni",
    wearer_role: "Sound Archivist, Pune",
    territory_slug: "malabar-salt",
    territory_name: "Malabar Salt",
    sort_order: 5,
  },
  {
    id: "quote-6",
    quote:
      "I wear Kutch Silt when travelling. It turns unfamiliar hotel linen into calm, dry earth.",
    wearer_name: "Claire Beaumont",
    wearer_role: "Curator, Lyon",
    territory_slug: "kutch-silt",
    territory_name: "Kutch Silt",
    sort_order: 6,
  },
];

export const SURVEY_STEPS: SurveyStep[] = [
  {
    stepNumber: "01",
    prompt: "Which elevation feels most like home?",
    subtitle: "Select the geography your body settles into first.",
    options: [
      {
        id: "coast",
        label: "Monsoon cliffside above salt water",
        detail: "Humid air, iron-rich stone, crushed wild fennel",
        weights: { "malabar-salt": 3, "basalt-rain": 1 },
      },
      {
        id: "plateau",
        label: "High dry ridge lined with cedar",
        detail: "Crisp altitude, toasted spice, quiet timber",
        weights: { "deccan-cedar": 3, "kutch-silt": 1 },
      },
      {
        id: "escarpment",
        label: "Volcanic rock in the first June rain",
        detail: "Cool petrichor, mineral mist, pale iris",
        weights: { "basalt-rain": 3, "malabar-salt": 1 },
      },
      {
        id: "orchard",
        label: "Misty highland orchard at dawn",
        detail: "Snapped green stem, bitter blossom, hillside moss",
        weights: { "coorg-neroli": 3, "deccan-cedar": 1 },
      },
    ],
  },
  {
    stepNumber: "02",
    prompt: "Which surface texture draws your hand?",
    subtitle: "Materiality dictates how an extrait sits on skin.",
    options: [
      {
        id: "wet-slate",
        label: "Damp slate & unbleached linen",
        detail: "Saline, airy, mineral-cool",
        weights: { "malabar-salt": 2, "basalt-rain": 2 },
      },
      {
        id: "charred-timber",
        label: "Dry cedar bark & rough stoneware",
        detail: "Resinous, grounded, architectural",
        weights: { "deccan-cedar": 3, "kutch-silt": 1 },
      },
      {
        id: "baked-clay",
        label: "Sun-warmed clay & fine desert silt",
        detail: "Powdery, amber-dry, intimate",
        weights: { "kutch-silt": 3, "basalt-rain": 1 },
      },
      {
        id: "cotton-paper",
        label: "Pressed herbarium paper & dew",
        detail: "Botanical, crisp, luminous",
        weights: { "coorg-neroli": 3, "malabar-salt": 1 },
      },
    ],
  },
  {
    stepNumber: "03",
    prompt: "How close should the territory travel with you?",
    subtitle: "All gameofperfumes compositions are compounded as extraits.",
    options: [
      {
        id: "skin-veil",
        label: "A quiet mineral aura held close to linen",
        detail: "Restrained projection, long meditative dry-down",
        weights: { "kutch-silt": 3, "basalt-rain": 2 },
      },
      {
        id: "crisp-trail",
        label: "A clear botanical contour in cool morning air",
        detail: "Bright opening that settles into moss and wood",
        weights: { "coorg-neroli": 2, "malabar-salt": 2 },
      },
      {
        id: "deep-anchor",
        label: "A resonant woody spine lasting into the next day",
        detail: "Dense resinous heart with enduring dry-down",
        weights: { "deccan-cedar": 3, "kutch-silt": 2 },
      },
    ],
  },
];
