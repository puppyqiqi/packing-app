/*
 * PackPal content
 * ---------------------------------------------------------------
 * Edit this file to change what the app says and which items it packs.
 * No other file needs to change for content edits.
 *
 * Quick guide
 *  - categories: the accordions on the packing list, in order.
 *  - items: each item needs a unique `id` within its category and a `name`.
 *  - when (optional): only include an item/tip for certain trips.
 *        when: { international: true }          -> international trips only
 *        when: { international: false }         -> domestic trips only
 *        when: { mode: 'plane' }                -> by plane only
 *        when: { mode: ['plane', 'car'] }       -> plane or car
 *    Leave `when` out and it applies to every trip.
 *  - Changes only affect NEW trips. Existing trips keep the list they were created with.
 */
window.PACKPAL_CONTENT = {

  /* ---------- Screen text ---------- */
  copy: {
    appName: 'PackPal',
    homeTitle: 'Your packing companion',
    heroTitle: 'Pack smart. Travel light.',
    heroBody: 'A packing list that fits your trip. Tell us where you\u2019re headed, and we\u2019ll handle the checklist.',
    newTripButton: 'Plan a new trip',
    myTrips: 'My trips',
    emptyTrips: 'No trips yet. Tap \u201CPlan a new trip\u201D to create your first packing list.',

    newTripBack: 'New trip',
    stepTitle: 'Tell us about your trip',
    stepSubtitle: 'A few quick details will help us create a packing list just for you.',
    qScope: 'Where are you traveling?',
    qMode: 'How are you getting there?',
    destinationQuestion: 'Where are you headed?',
    destinationPlaceholder: 'Search for a destination',
    dateQuestion: 'When are you leaving?',
    datePlaceholder: 'Select a date',
    continueButton: 'Continue',
    generateButton: 'Generate packing list',
    generatingButton: 'Building your list\u2026',

    tripBack: 'My trip',
    addItemPlaceholder: 'Add item',
    weatherNote: 'Based on historical weather averages. Actual conditions may vary.',
    weatherOffline: 'Weather averages unavailable right now. We\u2019ll try again when you\u2019re online.',
    deleteTrip: 'Delete trip',
    deleteTitle: 'Delete this trip?',
    deleteBody: 'The packing list will be removed from this phone.',

    // Swipe to hide, packed items, undo
    hideLabel: 'Hide',
    packedLabel: 'Packed',
    hiddenItems: 'Hidden items',
    restore: 'Restore',
    deleteItem: 'Delete',
    undo: 'Undo',
    hiddenSnack: 'hidden'   // shown as: \u201CPassport\u201D hidden
  },

  /* ---------- Packing list ---------- */
  categories: [
    {
      id: 'documents',
      name: 'Documents and cards',
      items: [
        { id: 'passport', name: 'Passport' },
        { id: 'drivers-license', name: 'Driver\u2019s license' },
        { id: 'cards', name: 'Cash, credit or debit cards' },
        { id: 'insurance', name: 'Travel insurance' },
        { id: 'accommodation', name: 'Accommodation confirmation' },
        { id: 'esim', name: 'Travel eSIM' }
      ]
    },
    {
      id: 'clothing',
      name: 'Clothing',
      items: [
        { id: 'tops-short', name: 'Tanks and short sleeve tops' },
        { id: 'tops-long', name: 'Long sleeve tops' },
        { id: 'underwear', name: 'Underwear' },
        { id: 'sleepwear', name: 'Sleepwear' },
        { id: 'pants', name: 'Sweatpants and Jeans' },
        { id: 'jackets', name: 'Jackets and coats' },
        { id: 'socks', name: 'Socks' },
        { id: 'shoes', name: 'Slippers and sneakers' },
        { id: 'swimsuit', name: 'Swimsuit' },
        { id: 'workout', name: 'Workout clothes' }
      ]
    },
    {
      id: 'toiletries',
      name: 'Toiletries and skincare',
      items: [
        { id: 'toothbrush', name: 'Toothbrush' },
        { id: 'toothpaste', name: 'Toothpaste' },
        { id: 'floss', name: 'Dental floss' },
        { id: 'deodorant', name: 'Deodorant' },
        { id: 'cleanser', name: 'Facial cleanser' },
        { id: 'moisturizer', name: 'Face moisturizer' },
        { id: 'eye-cream', name: 'Eye cream' },
        { id: 'hand-cream', name: 'Hand cream' },
        { id: 'face-mask', name: 'Face mask' },
        { id: 'sunscreen', name: 'Sunscreen' },
        { id: 'foundation', name: 'Foundation' },
        { id: 'concealer', name: 'Concealer' },
        { id: 'shampoo', name: 'Shampoo and conditioner' },
        { id: 'lip', name: 'Lip balm and lip stick' },
        { id: 'pads', name: 'Pads' },
        { id: 'towels', name: 'Towels' }
      ]
    },
    {
      id: 'health',
      name: 'Health',
      items: [
        { id: 'vitamins', name: 'Vitamins' },
        { id: 'painkillers', name: 'Tylenol and Advil' },
        { id: 'bandaid', name: 'Band aid' },
        { id: 'medical-masks', name: 'Medical masks' },
        { id: 'sanitizer', name: 'Hand sanitizer' },
        { id: 'sleep-aids', name: 'Eye mask and ear plugs' },
        { id: 'eye-drops', name: 'Eye drops' },
        { id: 'water-bottle', name: 'Water bottle' }
      ]
    },
    {
      id: 'electronics',
      name: 'Electronics',
      items: [
        { id: 'chargers', name: 'Chargers and cables' },
        { id: 'power-bank', name: 'Power bank' },
        { id: 'cameras', name: 'Cameras' },
        { id: 'drone', name: 'Drone' },
        { id: 'laptop', name: 'Laptop' },
        { id: 'ipad', name: 'iPad' },
        { id: 'headphones', name: 'Headphones' },
        { id: 'tripod', name: 'Camera tripod' }
      ]
    },
    {
      id: 'accessories',
      name: 'Accessories',
      items: [
        { id: 'watch', name: 'Watch' },
        { id: 'jewelry', name: 'Necklace, bracelet, and ring' },
        { id: 'hair', name: 'Hair band and scrunchies' },
        { id: 'glasses', name: 'Prescription glasses' },
        { id: 'sunglasses', name: 'Sunglasses' },
        { id: 'hat', name: 'Hat' },
        { id: 'scarf', name: 'Scarf and gloves' },
        { id: 'waist-bag', name: 'Waist bag' },
        { id: 'tote', name: 'Reusable tote' },
        { id: 'umbrella', name: 'Umbrella' }
      ]
    }
  ],

  /* ---------- Dismissible tips on the packing list ---------- */
  banners: [
    {
      id: 'passport-validity',
      title: 'Check your passport validity',
      body: 'Some destinations require at least 6 months of passport validity. Check the rules before you fly.',
      when: { international: true }
    },
    {
      id: 'carry-on-liquids',
      title: 'Pack carry-on liquids together',
      body: 'Many airports limit liquids to 100 ml per container in one clear bag. Check your airport\u2019s rules.',
      when: { mode: 'plane' }
    }
  ],

  /* ---------- Weather summary + packing tip ---------- */
  weather: {
    // Share of days with measurable rain (1 mm+) needed to say "often rainy" / "sometimes rainy"
    oftenRainyShare: 0.40,
    sometimesRainyShare: 0.25,
    // Average of each day's top wind speed (km/h) above which we say "windy"
    windyKmh: 30,

    // Temperature bands, matched on the average daily HIGH (degrees C).
    // The first band whose `upTo` is above the average wins.
    bands: [
      { upTo: -2,  label: 'Freezing', tip: 'cold' },
      { upTo: 5,   label: 'Cold',     tip: 'cold' },
      { upTo: 13,  label: 'Cool',     tip: 'cool' },
      { upTo: 21,  label: 'Mild',     tip: 'mild' },
      { upTo: 28,  label: 'Warm',     tip: 'warm' },
      { upTo: 999, label: 'Hot',      tip: 'hot'  }
    ],

    // `dry` is used normally; `wet` is used when the destination is often rainy.
    tips: {
      cold: {
        dry: 'Bring a heavy coat, thermal layers, gloves, and a hat.',
        wet: 'Bring a heavy waterproof coat, thermal layers, gloves, a hat, and waterproof boots.'
      },
      cool: {
        dry: 'Bring warm layers, a light jacket, and comfortable walking shoes.',
        wet: 'Bring warm layers, a waterproof jacket, and comfortable, water-resistant shoes.'
      },
      mild: {
        dry: 'Bring light layers and a jacket for the evenings.',
        wet: 'Bring light layers and a light waterproof jacket.'
      },
      warm: {
        dry: 'Bring breathable clothes, sunscreen, and sunglasses.',
        wet: 'Bring breathable clothes, a light rain jacket, and sunscreen.'
      },
      hot: {
        dry: 'Bring light, breathable clothes, a hat, sunscreen, and a refillable water bottle.',
        wet: 'Bring light, breathable clothes, a compact umbrella, and sunscreen.'
      }
    }
  }
};
