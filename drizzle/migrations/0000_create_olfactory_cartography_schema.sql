-- 1. Territories catalog
CREATE TABLE public.territories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  terrain_type TEXT NOT NULL CHECK (terrain_type IN ('Coastal', 'Woodland', 'Mineral', 'Floral')),
  one_liner TEXT NOT NULL,
  story TEXT NOT NULL,
  perfumer_note TEXT NOT NULL,
  coordinates TEXT NOT NULL,
  elevation_range TEXT NOT NULL,
  concentration TEXT NOT NULL,
  batch_number TEXT NOT NULL,
  maceration_weeks INTEGER NOT NULL,
  harvest_season TEXT NOT NULL,
  topo_seed INTEGER NOT NULL,
  image_key TEXT NOT NULL,
  price_50ml_cents INTEGER NOT NULL,
  price_100ml_cents INTEGER NOT NULL,
  price_sample_cents INTEGER NOT NULL,
  top_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  heart_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  base_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.territories TO anon, authenticated;
GRANT ALL ON public.territories TO service_role;

ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view territories"
  ON public.territories
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 2. Journal posts
CREATE TABLE public.journal_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  category TEXT NOT NULL,
  reading_time_minutes INTEGER NOT NULL,
  published_date TEXT NOT NULL,
  coordinates TEXT NOT NULL,
  image_key TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  pull_quote TEXT NOT NULL,
  body_paragraphs JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.journal_posts TO anon, authenticated;
GRANT ALL ON public.journal_posts TO service_role;

ALTER TABLE public.journal_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view journal posts"
  ON public.journal_posts
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 3. Editorial wearer quotes ("Worn By")
CREATE TABLE public.worn_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote TEXT NOT NULL,
  wearer_name TEXT NOT NULL,
  wearer_role TEXT NOT NULL,
  territory_slug TEXT NOT NULL REFERENCES public.territories(slug) ON DELETE CASCADE,
  territory_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.worn_quotes TO anon, authenticated;
GRANT ALL ON public.worn_quotes TO service_role;

ALTER TABLE public.worn_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view worn quotes"
  ON public.worn_quotes
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 4. Customer orders
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  shipping_address JSONB NOT NULL,
  items JSONB NOT NULL,
  subtotal_cents INTEGER NOT NULL,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'Confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 5. Saved addresses
CREATE TABLE public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  label TEXT NOT NULL,
  full_name TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  region TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  country TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.addresses TO authenticated;
GRANT ALL ON public.addresses TO service_role;

ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own addresses"
  ON public.addresses
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own addresses"
  ON public.addresses
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own addresses"
  ON public.addresses
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own addresses"
  ON public.addresses
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 6. Newsletter subscribers
CREATE TABLE public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT INSERT ON public.newsletter_subscribers TO anon, authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can subscribe to the newsletter"
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Seed the 5 fragrance territories
INSERT INTO public.territories (
  slug, name, terrain_type, one_liner, story, perfumer_note,
  coordinates, elevation_range, concentration, batch_number,
  maceration_weeks, harvest_season, topo_seed, image_key,
  price_50ml_cents, price_100ml_cents, price_sample_cents,
  top_notes, heart_notes, base_notes, sort_order
) VALUES
(
  'malabar-salt',
  'Malabar Salt',
  'Coastal',
  'Wet laterite cliffs, crushed sea fennel, and rain-cooled vetiver root.',
  'Distilled from the hour before the southwest monsoon breaks over the Konkan shoreline. Salt crust dries on warm red basalt while wild coastal fennel and crushed curry leaf sharpen the humid air, settling into an earthy anchor of aged khaki vetiver.',
  'We held the saline accord below 8% so the mineral skin of the coastline reads as damp stone rather than synthetic marine spray.',
  '15.4909° N · 73.8278° E',
  '12m – 340m',
  '32% Extrait',
  'MS-014',
  14,
  'Late May Harvest',
  104,
  'malabar-salt',
  19500,
  29000,
  3800,
  '[{"name":"Sea Fennel","percentage":18,"origin":"Konkan Coast"},{"name":"Green Bergamot","percentage":12,"origin":"Calabria"},{"name":"Crushed Salt","percentage":8,"origin":"Rann Pan"}]'::jsonb,
  '[{"name":"Wet Laterite Accord","percentage":16,"origin":"Western Ghats"},{"name":"Cypress Needle","percentage":11,"origin":"Nilgiris"},{"name":"Black Pepper CO2","percentage":7,"origin":"Wayanad"}]'::jsonb,
  '[{"name":"Khus Vetiver Root","percentage":15,"origin":"Kannauj"},{"name":"Driftwood Cedar","percentage":8,"origin":"Malabar"},{"name":"White Ambergris","percentage":5,"origin":"Botanical Lab"}]'::jsonb,
  1
),
(
  'deccan-cedar',
  'Deccan Cedar',
  'Woodland',
  'High-plateau dry cedarwood, toasted cardamom husk, and mountain cypress.',
  'A study in elevation and dry heat across the Sahyadri ridge at dusk. Sun-cured Himalayan cedar shavings meet green-black cardamom pods cracked over iron, softening slowly into resinous labdanum and smoked birch.',
  'Macerated fourteen weeks in dark stoneware to round the resinous edge of Atlas and Himalayan cedar without sweetening the dry-down.',
  '18.5204° N · 73.8567° E',
  '560m – 1120m',
  '30% Extrait',
  'DC-021',
  16,
  'Autumn Plateau Cut',
  218,
  'deccan-cedar',
  21000,
  31000,
  3800,
  '[{"name":"Black Cardamom","percentage":14,"origin":"Sikkim"},{"name":"Dry Juniper Berry","percentage":10,"origin":"Himalaya"},{"name":"Bitter Grapefruit Peel","percentage":8,"origin":"Nagpur"}]'::jsonb,
  '[{"name":"Himalayan Cedarwood","percentage":22,"origin":"Himachal"},{"name":"Crushed Cypress","percentage":12,"origin":"Sahyadri"},{"name":"Clary Sage Leaf","percentage":6,"origin":"Kashmir"}]'::jsonb,
  '[{"name":"Cistus Labdanum","percentage":13,"origin":"Andalusia"},{"name":"Smoked Birch Tar","percentage":9,"origin":"Nordic Kiln"},{"name":"Dry Oakmoss","percentage":6,"origin":"Low-Atranol"}]'::jsonb,
  2
),
(
  'basalt-rain',
  'Basalt Rain',
  'Mineral',
  'First petrichor on dark volcanic rock, cold orris butter, and limestone.',
  'Mapped from the sheer basalt escarpments of Mahabaleshwar during the first week of June. Cold geosmin rises off sun-heated volcanic stone, suspended in powdery three-year-aged iris pallida and quiet mineral musk.',
  'Traditional mitti attar forms the geological spine here—earth baked in clay kilns and co-distilled into sandalwood oil, stripped of any nostalgic sweetness.',
  '17.9237° N · 73.6586° E',
  '820m – 1438m',
  '34% Extrait',
  'BR-009',
  18,
  'First Monsoon Draw',
  347,
  'basalt-rain',
  22500,
  33000,
  4000,
  '[{"name":"Cold Rain Geosmin","percentage":15,"origin":"Kannauj Mitti"},{"name":"Angelica Root","percentage":11,"origin":"Belgium"},{"name":"Galbanum Sap","percentage":7,"origin":"Iran"}]'::jsonb,
  '[{"name":"Iris Pallida Butter","percentage":19,"origin":"Florence"},{"name":"Volcanic Basalt Mineral","percentage":14,"origin":"Deccan Traps"},{"name":"Violet Leaf Absolute","percentage":8,"origin":"Egypt"}]'::jsonb,
  '[{"name":"Mysore Sandalwood","percentage":12,"origin":"Plantation"},{"name":"Ambroxide Crystal","percentage":9,"origin":"Atelier"},{"name":"Pale Vetiver","percentage":5,"origin":"Haiti"}]'::jsonb,
  3
),
(
  'coorg-neroli',
  'Coorg Neroli',
  'Floral',
  'Highland mist, snapped bitter-orange stem, wild jasmine bud, and moss.',
  'An unsentimental botanical study of shade-grown Kodagu orchards at 6 a.m. Rather than honeyed white petals, we distilled the whole bruised branch—sharp green petitgrain, damp leaf vein, unopen jasmine bud, and cool hillside lichen.',
  'Steam-distilled within four hours of picking so the green, slightly bitter stem stays present through the sixth hour on skin.',
  '12.4244° N · 75.7382° E',
  '900m – 1525m',
  '28% Extrait',
  'CN-017',
  12,
  'March Blossom Pick',
  462,
  'coorg-neroli',
  19000,
  28500,
  3600,
  '[{"name":"Bitter Orange Petitgrain","percentage":20,"origin":"Coorg"},{"name":"Green Mandarin Zest","percentage":11,"origin":"Kodagu"},{"name":"Crushed Coriander Seed","percentage":7,"origin":"Rajasthan"}]'::jsonb,
  '[{"name":"Neroli Blossom","percentage":18,"origin":"Coorg Estate"},{"name":"Unopened Jasmine Bud","percentage":12,"origin":"Madurai"},{"name":"White Tea Leaf","percentage":8,"origin":"Nilgiris"}]'::jsonb,
  '[{"name":"Hillside Lichen","percentage":10,"origin":"Western Ghats"},{"name":"Ambrette Seed","percentage":9,"origin":"Ecuador"},{"name":"Blonde Cedar","percentage":5,"origin":"Virginia"}]'::jsonb,
  4
),
(
  'kutch-silt',
  'Kutch Silt',
  'Mineral',
  'Sun-baked salt flat wind, Omani frankincense, dried immortelle, and clay.',
  'Drawn from the luminous, wind-scoured horizon of the Rann of Kutch in winter. Dry mineral dust and warm clay meet silver-green frankincense tears, papery immortelle flower, and skin-warm ambrette.',
  'Our highest concentration at 35% extrait. It sits close to the body like sun-warmed linen, revealing dry resinous strata over ten hours.',
  '23.7337° N · 69.8597° E',
  '4m – 180m',
  '35% Extrait',
  'KS-011',
  20,
  'Winter Salt Harvest',
  589,
  'kutch-silt',
  24000,
  35000,
  4200,
  '[{"name":"Silver Frankincense","percentage":17,"origin":"Dhofar"},{"name":"Pink Peppercorn","percentage":9,"origin":"Reunion"},{"name":"Dry Cumin Seed","percentage":6,"origin":"Gujarat"}]'::jsonb,
  '[{"name":"Baked Clay Accord","percentage":16,"origin":"Kutch"},{"name":"Dried Immortelle","percentage":14,"origin":"Corsica"},{"name":"Papyrus Reed","percentage":9,"origin":"Nile Delta"}]'::jsonb,
  '[{"name":"Ambrette Musk Seed","percentage":14,"origin":"Peru"},{"name":"Myrrh Resinoid","percentage":9,"origin":"Somalia"},{"name":"Guaiac Wood","percentage":6,"origin":"Paraguay"}]'::jsonb,
  5
);

-- Seed 3 editorial journal posts
INSERT INTO public.journal_posts (
  slug, title, subtitle, category, reading_time_minutes, published_date,
  coordinates, image_key, excerpt, pull_quote, body_paragraphs, sort_order
) VALUES
(
  'monsoon-vetiver-elevation',
  'On Rain-Washed Vetiver & Red Laterite',
  'Field measurements from the Konkan escarpment prior to the June break.',
  'FIELD NOTE 01',
  5,
  '2026-06-14',
  '15.4909° N · 73.8278° E',
  'journal-monsoon',
  'Why coastal vetiver harvested from iron-rich laterite soil carries a dry, mineral salinity impossible to replicate in alluvial plains.',
  'A fragrance should behave like weather moving across topography—never a static wall of sweetness, always shifting with altitude and skin temperature.',
  '["In late May along the Konkan ridge, the barometric pressure drops three days before the first rain arrives. Iron-rich red laterite cools at dusk, releasing a metallic, dry vapour that local distillers recognize before a single cloud forms offshore.","When we began mapping Malabar Salt, our first fourteen trials leaned too heavily on conventional marine synthetics. On paper they read clean; on skin they flattened into laundry ozone within twenty minutes. We discarded the entire line of trials and returned to field specimens.","The turning point came from co-distilling washed khus roots with dried coastal fennel stems harvested two hundred meters above the tide line. The root contributed damp earth without mud; the fennel introduced a crisp, bitter-green contour that held steady in high humidity.","Each batch of Malabar Salt rests fourteen weeks in unglazed ceramic before filtration. The result wears like linen left outdoors on a stone balustrade as the monsoon turns inland."]'::jsonb,
  1
),
(
  'geology-of-petrichor',
  'The Geology of Petrichor',
  'Co-distilling sun-baked volcanic clay and three-year Florentine orris butter.',
  'FIELD NOTE 02',
  6,
  '2026-08-03',
  '17.9237° N · 73.6586° E',
  'journal-basalt',
  'How traditional Kannauj mitti distillation inspired the mineral strata inside Basalt Rain.',
  'Stone has no scent of its own until water wakes the trapped oils of lichen, dust, and clay resting in its pores.',
  '["Geological strata tell time in compression. Perfumery tells time in evaporation. Placing the two frameworks side by side gave us our structural vocabulary: top notes as exposed atmosphere, heart notes as topsoil and vegetation, base notes as bedrock.","In Kannauj, copper deg stills have captured the smell of baked earth for centuries by firing discs of river clay in the sun and distilling their vapour directly into sandalwood. For Basalt Rain, we worked with volcanic silt collected along the Mahabaleshwar plateau.","Paired with iris pallida aged thirty-six months until its irones turn cool and architectural, the mitti accord loses its sweet nostalgia and takes on the austere temperature of wet basalt after a cloudburst.","Wear it in dry winter air and the limestone and angelica dominate; wear it in rain and the dark mineral heart rises immediately to the surface."]'::jsonb,
  2
),
(
  'slow-maceration-stoneware',
  'Sixteen Weeks in the Dark',
  'Why we rest every small-batch extrait in numbered vessels before bottling.',
  'ATELIER LOG 03',
  4,
  '2026-10-19',
  '18.5204° N · 73.8567° E',
  'journal-maceration',
  'Inside our Pune compounding room: hand-numbered batches, cold filtration, and the patience required at 30%+ concentration.',
  'High concentration is not about volume or projection; it is about slowing the speed at which a landscape unfolds.',
  '["Most contemporary fragrances are compounded, chilled for forty-eight hours, and bottled for immediate shipment. At high extrait concentrations between 28% and 35%, haste leaves seams visible between natural resins and volatile citrus.","In our Pune studio, every batch is mixed by weight in twenty-liter lots, logged by harvest season, and rested between twelve and twenty weeks in dark vessels held at 14°C. No dyes, no UV stabilizers, no synthetic fixatives designed to shout across a room.","Week by week, we draw two-milliliter survey vials and blot them beside the previous batch. Around week twelve, the sharp edges between cedarwood, cardamom, and oakmoss dissolve into a single continuous terrain.","When a bottle leaves the atelier with its typed batch stamp, it carries the exact calendar of its resting period."]'::jsonb,
  3
);

-- Seed 6 editorial wearer quotes
INSERT INTO public.worn_quotes (
  quote, wearer_name, wearer_role, territory_slug, territory_name, sort_order
) VALUES
(
  'It smells like stepping onto a stone verandah just as the first June rain hits warm iron.',
  'Meera Deshmukh',
  'Architect, Mumbai',
  'basalt-rain',
  'Basalt Rain',
  1
),
(
  'Dry, architectural cedar without a trace of sugar. It stays in my wool coat for four days.',
  'Henrik Lindqvist',
  'Bookbinder, Copenhagen',
  'deccan-cedar',
  'Deccan Cedar',
  2
),
(
  'Finally a neroli that remembers the snapped green stem and damp shade rather than pastry.',
  'Ananya Rao',
  'Botanical Illustrator, Bengaluru',
  'coorg-neroli',
  'Coorg Neroli',
  3
),
(
  'Quiet enough for a ceramic studio, yet strangers keep asking what mineral air follows me.',
  'Kenji Takahashi',
  'Ceramicist, Kyoto',
  'kutch-silt',
  'Kutch Silt',
  4
),
(
  'Salt, wet laterite, and khus root—it carries the entire Konkan coastline in two sprays.',
  'Devika Kulkarni',
  'Sound Archivist, Pune',
  'malabar-salt',
  'Malabar Salt',
  5
),
(
  'I wear Kutch Silt when travelling. It turns unfamiliar hotel linen into calm, dry earth.',
  'Claire Beaumont',
  'Curator, Lyon',
  'kutch-silt',
  'Kutch Silt',
  6
);
