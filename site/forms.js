// Streets to Home adoption application — the questions for the online form (apply.html).
// Mirrors the printable PDF in site/forms/streets-to-home-adoption-application.pdf. Edit questions here.
//
// Item types: text · long · email · tel · date · radio · check · pair · sub (sub-heading) · info (paragraph) · consent
//   k    answer key (stable — answers are stored under it)      q    question text
//   o    options (radio = pick one, check = pick any)            d    lines for details (0 = none; >1 = long answer)
//   req  required online                                         n    lines for text/long answers
(function () {
  const R = (k, q, o, extra = {}) => ({ t: 'radio', k, q, o, ...extra });
  const T = (k, q, extra = {}) => ({ t: 'text', k, q, n: 1, ...extra });
  const L = (k, q, n = 2, extra = {}) => ({ t: 'long', k, q, n, ...extra });
  const P = (a, b) => ({ t: 'pair', a, b });
  const YN = ['Yes', 'No'];
  const YNM = ['Yes', 'No', 'Maybe'];

  const ADOPT = {
    id: 'adopt',
    title: 'Cat & Dog Adoption Application',
    tagline: 'From the Streets to Safety. From Survival to Love.',
    intro: [
      'Thank you for offering a rescue animal a home. Our priority is a safe, loving and permanent home suited to each individual animal.',
      'There are no necessarily right or wrong answers, so please answer fully and honestly. Applicants must be 18 or over. Sending an application does not guarantee adoption.',
    ],
    thanks: 'Thank you for taking the time to complete our questionnaire. Every question is there because we take our responsibility to our rescued animals very seriously. Our goal is to find them the right forever home.',
    signoff: 'Caroline x, Streets to Home',
    pdf: 'forms/streets-to-home-adoption-application.pdf',
    sections: [
      {
        title: 'About you',
        items: [
          P(T('full_name', 'Full name', { req: true, ac: 'name' }), T('dob', 'Date of birth', { t: 'date' })),
          P(T('email', 'Email address', { t: 'email', req: true, ac: 'email' }), T('phone', 'Telephone / WhatsApp', { t: 'tel', req: true, ac: 'tel' })),
          L('address', 'Full address', 2, { req: true, ac: 'street-address' }),
          P(T('country', 'Country', { req: true, ac: 'country-name' }), T('occupation', 'Occupation')),
          T('social', 'Social media profile (optional)'),
          P(T('time_at_address', 'How long have you lived at this address?'), T('time_in_country', 'How long do you expect to stay in this country?')),
          L('moving', 'Are you planning to move home or country in the foreseeable future? Please give details', 2),
        ],
      },
      {
        title: 'Your household',
        items: [
          R('property', 'Property type', ['House', 'Apartment', 'Villa', 'Compound', 'Other'], { req: true }),
          R('living', 'Your living arrangement', ['Own', 'Rent', 'With family', 'Shared'], { req: true }),
          R('landlord', 'If renting, does your landlord allow pets?', ['Yes', 'No', 'Not sure', 'N/A']),
          P(T('adults', 'Adults (number and ages)'), T('children', 'Children (number and ages)')),
          R('all_agree', 'Is everyone in the household aware of and in agreement with the adoption?', YN, { req: true }),
          L('allergies', 'Does anyone in the household have allergies to animals? Please give details', 2),
        ],
      },
      {
        title: 'Your home environment',
        items: [
          L('home', 'Describe your home, including any garden, balcony or terrace', 3),
          L('outdoor_secure', 'Are these outdoor areas fully secured? If so, how?', 2),
          R('balcony', 'Is your balcony secured?', ['Yes', 'No', 'No balcony']),
          R('windows', 'Are your windows secured (nets, screens or barriers)?', ['Yes', 'No', 'Partly']),
          R('safety_changes', 'Will you make any extra safety changes we consider necessary before the animal arrives?', YN),
          R('lives', 'The animal will live', ['Indoors only', 'Secure garden', 'Catio', 'Indoor-outdoor']),
          L('outdoor_access', 'If it will have outdoor access, what kind? (free, enclosed garden, secured balcony, catio, harness, other)', 2),
          L('day_night', 'Where will the animal spend the day, and where will it sleep at night?', 2),
        ],
      },
      {
        title: 'Your experience and pets',
        items: [
          L('experience', 'Have you had animals before? Tell us about your experience', 3),
          L('current_pets', 'Current pets: species, breed, age, sex, personality and temperament', 3),
          R('pets_vaccinated', 'Are your current pets vaccinated?', ['Yes', 'No', 'No pets']),
          R('pets_neutered', 'Are your current pets neutered / spayed?', ['Yes', 'No', 'No pets']),
          L('past_pets', 'Pets owned in the last 5 years and earlier: where are they now? (passed away, rehomed, surrendered, lost, living elsewhere)', 3),
          P(T('vet_clinic', 'Veterinary clinic (if you have one)'), T('vet_phone', 'Clinic telephone', { t: 'tel' })),
          P(T('ref_name', 'Personal reference (name)'), T('ref_phone', 'Reference telephone', { t: 'tel' })),
        ],
      },
      {
        title: 'The animal you wish to adopt',
        items: [
          R('interested_in', 'Interested in', ['Cat', 'Dog', 'Either'], { req: true }),
          P(T('pref_age', 'Preferred age'), T('pref_sex', 'Preferred sex')),
          T('pref_temperament', 'Preferred temperament'),
          T('animal_name', 'Name of the specific animal you are interested in (if any)'),
          L('why', 'Why would you like to adopt, and why this particular animal?', 3),
          R('consider_others', 'If that animal is no longer available, would you consider others?', YNM),
          R('blind', 'Would you consider a blind animal?', YNM),
          R('senior', 'A senior animal?', YNM),
          R('medication', 'An animal needing medication?', YNM),
          R('fiv', 'An FIV+ cat?', YNM),
          R('medical_needs', 'An animal with ongoing medical needs?', YNM),
        ],
      },
      {
        title: 'Daily life and care',
        items: [
          T('hours_alone', 'How many hours a day will the animal normally be left alone?', { req: true }),
          T('carer', 'Who will be mainly responsible for day-to-day care?'),
          L('holidays', 'What arrangements will you make during holidays or travel?', 2),
          P(T('emergency_name', 'Emergency caregiver name'), T('emergency_phone', 'Emergency caregiver telephone', { t: 'tel' })),
          L('behaviour', 'If the animal is slow to settle, shy or fearful, has toileting accidents, scratches furniture, becomes anxious or develops other behaviour difficulties, how would you manage this?', 3),
        ],
      },
      {
        title: 'Veterinary care and costs',
        items: [
          R('afford', 'Can you afford food and lifelong vet care (check-ups, vaccinations, parasite and emergency treatment)?', YN, { req: true }),
          L('chronic', 'What would you do if your pet developed a chronic illness or disability, or needed an expensive procedure?', 3),
          R('fee', 'An adoption fee of £250 helps cover rescue, care, preparation and part of the travel from Qatar. Are you happy to pay it?', YN, { req: true }),
        ],
      },
      {
        title: 'Long-term commitment',
        items: [
          R('lifetime', 'Are you prepared to care for this animal for the rest of its life, potentially 15 years or more?', YN, { req: true }),
          L('circumstances', 'What would happen to the animal if your circumstances changed (moving home or country, new job, baby, relationship changes, money difficulties)?', 3),
          R('never_abandon', 'Do you agree never to abandon, sell or independently give or rehome the animal?', YN, { req: true }),
          R('contact_us', 'Do you agree to contact us immediately if you can no longer care for the animal?', YN, { req: true }),
          R('updates', 'Do you agree to send us occasional updates, photos or videos?', YN),
        ],
      },
      {
        title: 'Video home check',
        items: [
          { t: 'info', q: 'After this form, we will ask for a video showing the entire household and any outdoor areas, including balconies, terraces, conservatories and gardens. Please briefly introduce yourself on camera at the start for verification. This helps us spot safety concerns and check the home suits the animal.' },
        ],
      },
      {
        title: 'Declaration',
        items: [
          { t: 'consent', k: 'declaration', req: true, q: 'I confirm that the information provided is accurate and complete. I understand that submitting this application does not guarantee adoption, and that Streets to Home may decline any application that is not in the best interests of the animal. I agree to a home check (in person or by video) and to Streets to Home contacting my vet and reference. If I can no longer keep the animal, I will contact Streets to Home first and will never abandon it. I consent to my details being used to assess this application.' },
          T('signature', 'Applicant signature (type full name)', { req: true }),
        ],
      },
    ],
  };

  const FORMS = { adopt: ADOPT };
  if (typeof module !== 'undefined') module.exports = FORMS;
  if (typeof window !== 'undefined') window.STH_FORMS = FORMS;
})();
