// Real, verifiable facts about Ooty and the Nilgiris, shown in the
// homepage's interactive destination panel.

// `proximity` is the approximate road distance from the resort in
// Lovedale — kept deliberately round ("≈") since exact figures vary by
// route. Roughly: Ooty town is ~5 km from Lovedale; Pykara ~24 km via
// Ooty; Doddabetta ~10 km via the Kotagiri road.
// `image` is the placeholder shown for each destination — replaceable via
// the /adminimage "Ooty attractions" section, which pairs photos with these
// entries by position.
export const attractions = [
  {
    title: "Ooty Lake",
    proximity: "≈4 km from the resort",
    icon: "water",
    image: "/attractions/ooty-lake.jpg",
    desc: "An artificial lake laid out in 1824, ringed by eucalyptus groves. Rent a boat or walk the shoreline path in the cool morning air.",
  },
  {
    title: "Doddabetta Peak",
    proximity: "≈10 km from the resort",
    icon: "landscape",
    image: "/attractions/doddabetta-peak.jpg",
    desc: "The highest point in the Nilgiris at about 2,637 m. On a clear day the telescope house at the summit gives sweeping views over the entire hill range.",
  },
  {
    title: "Nilgiri Mountain Railway",
    proximity: "≈5 km · also halts at Lovedale station",
    icon: "train",
    image: "/attractions/nilgiri-railway.jpg",
    desc: "A UNESCO World Heritage mountain railway. The narrow-gauge \"toy train\" winds from Mettupalayam up through Coonoor to Ooty, one of the great train journeys in India.",
  },
  {
    title: "Government Botanical Garden",
    proximity: "≈6 km from the resort",
    icon: "local_florist",
    image: "/attractions/botanical-garden.jpg",
    desc: "Laid out in 1848 in the Italian style, terraced across a hillside with a fossilised tree trunk estimated at over 20 million years old.",
  },
  {
    title: "Tea Estates & Tea Museum",
    proximity: "Tea Museum ≈6 km · estates all around",
    icon: "emoji_food_beverage",
    image: "/attractions/tea-estates.jpg",
    desc: "The Nilgiris are one of India's great tea-growing regions. Estate visits and tastings around Ooty and Coonoor show the leaf from bush to cup.",
  },
  {
    title: "Pykara Lake & Falls",
    proximity: "≈24 km from the resort",
    icon: "water_drop",
    image: "/attractions/pykara-lake.jpg",
    desc: "A quieter spot for boating on the lake and a short walk to the falls, framed by shola forest.",
  },
  {
    title: "Rose Garden",
    proximity: "≈4 km from the resort",
    icon: "local_florist",
    image: "/attractions/rose-garden.jpg",
    desc: "Terraced across a hillside near Elk Hill, one of the largest rose gardens in India with several thousand varieties.",
  },
];

export const seasons = [
  {
    title: "Apr - Jun",
    desc: "Summer relief season and the busiest months, with mild days and cool evenings while the plains bake.",
  },
  {
    title: "Sep - Nov",
    desc: "Post-monsoon greenery, clearer skies, and noticeably fewer crowds than summer.",
  },
  {
    title: "Dec - Feb",
    desc: "The coolest stretch of the year, occasionally down to near-freezing at night. Crisp mornings, good visibility.",
  },
];
