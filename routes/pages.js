const express = require('express');
const router = express.Router();

// Renders the page-specific content template first, then wraps the resulting
// HTML in views/layout.ejs (head/nav/footer + shared scripts). This gives us
// layout reuse across all 14 pages without adding a layout-engine dependency.
function renderPage(res, next, page, locals) {
    res.render(page, locals, (err, html) => {
        if (err) return next(err);
        res.render('layout', {...locals, page, body: html});
    });
}

// ---- placeholder data (Task 3: static only, no DB yet) ----------------

const companies = [
    {icon: '🏛', name: 'Ararat Insurance', rating: 9.2, activePolicyCount: 12, foundedYear: 1998, tags: ['Auto', 'Health', 'Property']},
    {icon: '🔵', name: 'Cascade Life', rating: 9.4, activePolicyCount: 8, foundedYear: 2005, tags: ['Life', 'Travel']},
    {icon: '🟢', name: 'Shield Armenia', rating: 8.8, activePolicyCount: 9, foundedYear: 2010, tags: ['Auto', 'Property']},
    {icon: '🟡', name: 'VitaSecure', rating: 8.1, activePolicyCount: 6, foundedYear: 2012, tags: ['Travel', 'Health']},
];

const policies = [
    {
        id: 1,
        company: companies[0],
        name: 'Comprehensive Auto Shield',
        topPick: true,
        typePill: {icon: '🚗', label: 'Auto'},
        stats: {maxCoverage: '10M AMD', duration: '365 Day', claimResponse: '24 Hours', basePrice: '28,000 AMD'},
        price: '28,000 AMD/mo.',
        description: 'Full coverage for your vehicle including collision, liability, theft, and natural disaster protection. Designed for drivers who want complete peace of mind on Armenian roads and beyond.',
        covered: [
            {name: 'Collision damage', limit: 'Up to 10,000,000 AMD'},
            {name: 'Third-party liability', limit: 'Up to 5,000,000 AMD'},
            {name: 'Theft & vandalism', limit: 'Up to 8,000,000 AMD'},
            {name: 'Natural disasters (flood, hail, fire)', limit: 'Up to 10,000,000 AMD'},
            {name: '24/7 roadside assistance', limit: 'Included'},
        ],
        notCovered: ['Driving under influence', 'Intentional damage', 'Racing or off-road events'],
    },
    {
        id: 2,
        company: companies[1],
        name: 'Essential Health Plan',
        topPick: true,
        typePill: {icon: '💼', label: 'Life'},
        stats: {maxCoverage: '5M AMD', duration: '365 Day', claimResponse: '48 Hours', basePrice: '19,900 AMD'},
        price: '19,900 AMD/mo.',
        description: 'Medical and dental coverage for everyday care and unexpected emergencies, with a nationwide network of partner clinics and cashless treatment at admission.',
        covered: [
            {name: 'Inpatient hospitalization', limit: 'Up to 5,000,000 AMD'},
            {name: 'Outpatient consultations', limit: 'Up to 500,000 AMD'},
            {name: 'Emergency dental care', limit: 'Up to 300,000 AMD'},
            {name: 'Prescribed medication', limit: 'Up to 200,000 AMD'},
            {name: '24/7 telemedicine', limit: 'Included'},
        ],
        notCovered: ['Cosmetic procedures', 'Pre-existing conditions (first 12 months)', 'Experimental treatments'],
    },
    {
        id: 3,
        company: companies[3],
        name: 'Travel Easy 90',
        topPick: true,
        typePill: {icon: '✈️', label: 'Travel'},
        stats: {maxCoverage: '2M AMD', duration: '365 Day', claimResponse: '24 Hours', basePrice: '7,890 AMD'},
        price: '7,890 AMD/mo.',
        description: 'Short-term travel and accident coverage for trips abroad, including emergency medical care, trip cancellation, and lost luggage protection.',
        covered: [
            {name: 'Emergency medical treatment abroad', limit: 'Up to 2,000,000 AMD'},
            {name: 'Trip cancellation', limit: 'Up to 500,000 AMD'},
            {name: 'Lost or delayed luggage', limit: 'Up to 200,000 AMD'},
            {name: 'Emergency evacuation', limit: 'Included'},
        ],
        notCovered: ['Extreme sports', 'Travel to sanctioned countries', 'Pre-existing conditions'],
    },
    {
        id: 4,
        company: companies[0],
        name: 'Home Guard Premium',
        topPick: true,
        typePill: {icon: '🏠', label: 'Property'},
        stats: {maxCoverage: '10M AMD', duration: '365 Day', claimResponse: '72 Hours', basePrice: '9,990 AMD'},
        price: '9,990 AMD/mo.',
        description: 'Home and real-estate coverage protecting your property against fire, natural disaster, theft, and structural damage.',
        covered: [
            {name: 'Fire and smoke damage', limit: 'Up to 10,000,000 AMD'},
            {name: 'Natural disasters (flood, earthquake)', limit: 'Up to 10,000,000 AMD'},
            {name: 'Burglary and theft', limit: 'Up to 3,000,000 AMD'},
            {name: 'Structural damage', limit: 'Up to 5,000,000 AMD'},
        ],
        notCovered: ['Wear and tear', 'Unoccupied property beyond 60 days', 'War or civil unrest'],
    },
    {
        id: 5,
        company: companies[0],
        name: 'Life +',
        topPick: false,
        typePill: {icon: '🚗', label: 'Auto'},
        stats: {maxCoverage: '20M AMD', duration: '365 Day', claimResponse: '24 Hours', basePrice: '42,000 AMD'},
        price: '42,000 AMD/mo.',
        description: 'Extended auto coverage with a higher liability ceiling for drivers who want maximum protection.',
        covered: [
            {name: 'Collision damage', limit: 'Up to 20,000,000 AMD'},
            {name: 'Third-party liability', limit: 'Up to 10,000,000 AMD'},
            {name: 'Theft & vandalism', limit: 'Up to 15,000,000 AMD'},
            {name: '24/7 roadside assistance', limit: 'Included'},
        ],
        notCovered: ['Driving under influence', 'Intentional damage', 'Racing or off-road events'],
    },
    {
        id: 6,
        company: companies[0],
        name: 'Casco',
        topPick: false,
        typePill: {icon: '🚗', label: 'Auto'},
        stats: {maxCoverage: '10M AMD', duration: '365 Day', claimResponse: '24 Hours', basePrice: '24,000 AMD'},
        price: '24,000 AMD/mo.',
        description: 'Standard collision damage waiver (CASCO) coverage for your vehicle at an accessible monthly rate.',
        covered: [
            {name: 'Collision damage', limit: 'Up to 10,000,000 AMD'},
            {name: 'Theft & vandalism', limit: 'Up to 8,000,000 AMD'},
            {name: '24/7 roadside assistance', limit: 'Included'},
        ],
        notCovered: ['Driving under influence', 'Intentional damage', 'Racing or off-road events'],
    },
];

const compareRows = [
    {type: 'section', label: '💰 Pricing'},
    {type: 'data', label: 'Monthly Premium', cells: ['35,000', '40,700'], bestIndex: 0},
    {type: 'data', label: 'Annual Total', cells: ['33,600', '488,400'], bestIndex: 0},
    {type: 'data', label: 'Deductible', cells: ['50,000', '80,000'], bestIndex: 0},
    {type: 'section', label: '🛡 Coverage'},
    {type: 'data', label: 'Max Coverage Amount', cells: ['10,000,000', '5,000,000'], bestIndex: 0},
    {type: 'data', label: 'Third-party Liability', cells: ['5,000,000', '3,000,000'], bestIndex: 0},
    {type: 'data', label: 'Duration Range', cells: ['30 – 365 days', '90 – 365 days'], bestIndex: 0},
    {type: 'section', label: '✨ Features'},
    {type: 'feature', label: 'Multi-year Discount', cells: [true, true]},
    {type: 'feature', label: 'Theft & Vandalism', cells: [true, true]},
    {type: 'feature', label: 'Natural Disasters', cells: [true, false]},
    {type: 'feature', label: '24/7 Roadside Assistance', cells: [true, false]},
    {type: 'feature', label: 'Replacement Vehicle', cells: [true, false]},
];

router.get('/', (req, res, next) => {
    renderPage(res, next, 'home', {
        title: 'Home',
        loggedIn: false,
        activeNav: null,
        compareCount: 2,
        topCompanies: companies.slice(0, 3),
        topPolicies: policies.slice(0, 4),
    });
});

router.get('/login', (req, res, next) => {
    renderPage(res, next, 'login', {
        title: 'Login',
        loggedIn: false,
        activeNav: null,
        compareCount: 2,
    });
});

router.get('/register', (req, res, next) => {
    renderPage(res, next, 'register', {
        title: 'Register',
        loggedIn: false,
        activeNav: null,
        compareCount: 2,
    });
});

router.get('/policies', (req, res, next) => {
    renderPage(res, next, 'policy-browse', {
        title: 'Browse Policies',
        loggedIn: false,
        activeNav: 'Policies',
        compareCount: 2,
        policies,
        filterCompanies: [
            {name: 'Ararat Insurance', checked: true},
            {name: 'Shield Armenia', checked: false},
            {name: 'Cascade Life', checked: false},
            {name: 'VitaSecure', checked: true},
        ],
    });
});

router.get('/policies/:id', (req, res, next) => {
    const policy = policies.find(p => p.id === Number(req.params.id)) || policies[0];
    renderPage(res, next, 'policy-detail', {
        title: policy.name,
        loggedIn: false,
        activeNav: null,
        compareCount: 2,
        policy,
    });
});

router.get('/compare', (req, res, next) => {
    renderPage(res, next, 'compare', {
        title: 'Compare Policies',
        loggedIn: false,
        activeNav: null,
        compareCount: 2,
        comparedPolicies: [
            {id: 1, company: companies[0], typePill: {icon: '🚗', label: 'Auto'}, name: 'Comprehensive Auto Shield', price: '28,000 AMD/mo.'},
            {id: 5, company: companies[0], typePill: {icon: '🚗', label: 'Auto'}, name: 'Comprehensive Auto Shield', price: '18,000 AMD/mo.'},
        ],
        compareRows,
    });
});

router.get('/companies', (req, res, next) => {
    renderPage(res, next, 'company-list', {
        title: 'Insurance Companies',
        loggedIn: false,
        activeNav: 'Companies',
        compareCount: 2,
        companies,
    });
});

router.get('/privacy-policy', (req, res, next) => {
    renderPage(res, next, 'privacy-policy', {
        title: 'Privacy Policy',
        loggedIn: false,
        activeNav: null,
        compareCount: 2,
        lastUpdated: 'January 15, 2025',
    });
});

router.get('/dashboard', (req, res, next) => {
    renderPage(res, next, 'dashboard', {
        title: 'Dashboard',
        loggedIn: true,
        activeNav: 'Dashboard',
        compareCount: 2,
        stats: {activePolicies: 3, totalPaid: '162,000 AMD', activeClaims: 2},
        myPolicies: [
            {company: companies[0], name: 'Comprehensive Auto Shield', typePill: {icon: '🚗', label: 'Auto'}, price: '28,000 AMD/mo.', statusLabel: 'Active', statusClass: 'active'},
            {company: companies[0], name: 'Comprehensive Auto Shield', typePill: {icon: '🚗', label: 'Auto'}, price: '28,000 AMD/mo.', statusLabel: 'Active', statusClass: 'active'},
            {company: companies[0], name: 'Comprehensive Auto Shield', typePill: {icon: '🚗', label: 'Auto'}, price: '28,000 AMD/mo.', statusLabel: 'Active', statusClass: 'active'},
        ],
        notifications: [
            {message: 'Your claim #CLM-0042 has been approved.', when: '2 hours ago'},
            {message: 'Payment of 162,100 AMD confirmed for Auto Shield policy.', when: 'Yesterday'},
            {message: 'Your Home Guard policy expired. Renew now', when: '3 days ago'},
            {message: 'Claim #CLM-0038 is under review.', when: '1 week ago'},
        ],
        recentClaims: [
            {id: 42, ref: 'CLM-0042', policyName: 'Comprehensive Auto Shield', incidentDate: 'Jan 10, 2025', submittedDate: 'Jan 12, 2025', statusLabel: 'Approved', statusClass: 'approved'},
            {id: 39, ref: 'CLM-0039', policyName: 'Essential Health Plan', incidentDate: 'Dec 28, 2024', submittedDate: 'Dec 30, 2024', statusLabel: 'Reviewing', statusClass: 'reviewing'},
            {id: 35, ref: 'CLM-0035', policyName: 'Home Guard Premium', incidentDate: 'Nov 15, 2024', submittedDate: 'Nov 17, 2024', statusLabel: 'Rejected', statusClass: 'rejected'},
        ],
    });
});

router.get('/profile', (req, res, next) => {
    renderPage(res, next, 'profile', {
        title: 'Profile',
        loggedIn: true,
        activeNav: 'Profile',
        compareCount: 2,
        user: {
            firstName: 'Ruben',
            lastName: 'Vardanyan',
            email: 'rubenvardanyan@gmail.com',
            phone: '+374 91 123 456',
            dateOfBirth: '16/03/2005',
            gender: 'Male',
            address: 'Armenia, Yerevan, Center',
        },
        preferences: [
            {title: 'Policy renewal reminders', description: 'Get notified 30, 14, and 7 days before expiry.', on: true},
            {title: 'Claim status updates', description: 'Be notified when your claim status changes.', on: true},
            {title: 'Payment confirmations', description: 'Receive a confirmation after each successful payment.', on: true},
            {title: 'New policy recommendations', description: 'Personalized suggestions based on your profile.', on: false},
            {title: 'Promotional offers', description: 'Discounts and special offers from partner companies.', on: false},
        ],
    });
});

router.get('/payment', (req, res, next) => {
    renderPage(res, next, 'payment', {
        title: 'Payment',
        loggedIn: true,
        activeNav: null,
        compareCount: 2,
        order: {
            policy: policies[0],
            startDate: 'March 15, 2026',
            endDate: 'Jul 15, 2026',
            duration: '6 months',
            basePrice: '168,000 AMD',
            processingFee: '2,500 AMD',
            discount: '8,400 AMD',
            total: '162,100 AMD',
        },
    });
});

router.get('/confirmation', (req, res, next) => {
    renderPage(res, next, 'confirmation', {
        title: 'Confirmation',
        loggedIn: true,
        activeNav: null,
        compareCount: 2,
        purchase: {
            userEmail: 'rubenvardanyan@gmail.com',
            reference: 'INS-2025-00847',
            status: 'Active',
            startDate: 'Jan 15, 2025',
            endDate: 'Jul 15, 2025',
            duration: '6 Months',
            policy: {...policies[0], maxCoverage: '10,000,000 AMD', claimResponse: '24 Hours'},
            paymentMethod: '💳 Visa ···4242',
            paymentDate: 'Jan 15, 2025 · 14:32',
            basePrice: '168,000 AMD',
            processingFee: '2,500 AMD',
            discount: '8,400 AMD',
            total: '162,100 AMD',
        },
    });
});

router.get('/claims/new', (req, res, next) => {
    renderPage(res, next, 'submit-claim', {
        title: 'Submit a Claim',
        loggedIn: true,
        activeNav: null,
        compareCount: 2,
        form: {incidentDate: '01/10/2026'},
        eligiblePolicies: [
            {id: 1, company: companies[0], name: 'Comprehensive Auto Shield', typePill: {icon: '🚗', label: 'Auto'}},
            {id: 2, company: companies[0], name: 'Life insurance', typePill: {icon: '💼', label: 'Life'}},
        ],
        selectedPolicyFacts: {
            policyNumber: 'POL-2024-0214',
            status: 'Active',
            maxCoverage: '5,000,000 AMD',
            validUntil: 'Mar 1, 2025',
            discount: '8,400 AMD',
            claimedAmount: '450,000 AMD',
        },
        uploadedDocuments: [
            {fileName: 'File_name2.Pdf', summary: 'PDF 1.2MB Uploaded 02.03.2026'},
            {fileName: 'File_name3.Pdf', summary: 'PDF 1.2MB Uploaded 02.03.2026'},
        ],
        documentChecklist: [
            "Police or incident report",
            "Photos of damage",
            "Repair or medical invoice",
            "Driver's license / ID copy",
            "Witness statements (if any)",
        ],
    });
});

router.get('/claims/:id', (req, res, next) => {
    renderPage(res, next, 'claim-detail', {
        title: 'Claim Details',
        loggedIn: true,
        activeNav: null,
        compareCount: 2,
        claim: {
            id: req.params.id,
            ref: 'CLM-0039',
            policyName: 'Essential Health Plan',
            policyStatus: 'Active',
            policyStartDate: 'Jan 15, 2025',
            policyEndDate: 'Jan 15, 2025',
            policyDuration: '6 Months',
            policyMaxCoverage: '10,000,000 AMD',
            claimResponse: '24 Hours',
            description: 'On February 28, 2026, I was admitted to Yerevan Medical Center for an emergency appendectomy. The surgery was completed successfully and I was discharged on December 30, 2024. Total medical expenses incurred were 450,000 including surgery, anesthesia, hospital stay, and post-operative medications.',
            documents: [
                {id: 1, fileName: 'File_name.Pdf', summary: 'PDF 1.2MB Uploaded 02.03.2026'},
                {id: 2, fileName: 'File_name2.Pdf', summary: 'PDF 1.2MB Uploaded 02.03.2026'},
                {id: 3, fileName: 'File_name3.Pdf', summary: 'PDF 1.2MB Uploaded 02.03.2026'},
            ],
            claimedAmount: '450,000 AMD',
            relatedPolicy: {
                company: companies[0],
                name: 'Comprehensive Auto Shield',
                typePill: {icon: '🚗', label: 'Auto'},
                policyNumber: 'POL-2024-0214',
                status: 'Active',
                maxCoverage: '5,000,000 AMD',
                validUntil: 'Mar 1, 2025',
                discount: '8,400 AMD',
            },
        },
    });
});

module.exports = router;
