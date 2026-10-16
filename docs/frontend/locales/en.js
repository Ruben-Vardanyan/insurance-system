// en translations: window.I18N.en, loaded by a <script> tag (fetch of a .json is blocked on file://).
window.I18N = window.I18N || {};
window.I18N.en = {
	"nav": {
		"home": "Home",
		"dashboard": "Dashboard",
		"policies": "Policies",
		"profile": "Profile",
		"companies": "Companies",
		"notifications": "Notifications",
		"notificationsAria": "Notifications ({{count}} unread)",
		"payments": "My Payments",
		"newClaim": "New Claim",
		"compare": "Compare {{count}}/3",
		"logOut": "Log Out",
		"logIn": "Log In",
		"signUp": "Sign Up",
		"menu": "Menu",
		"admin": "Administration"
	},
	"footer": {
		"privacyPolicy": "Privacy Policy",
		"terms": "Terms of Service",
		"about": "About",
		"contact": "Contact",
		"copyright": "© 2026 InsureNow. All rights reserved."
	},
	"home": {
		"heroTag": "ARMENIA'S INSURANCE MARKETPLACE",
		"heroTitleLead": "Find your insurance",
		"heroTitleAccent": "simply and fast",
		"heroSubtitle": "Compare insurance policies from top companies, calculate your premium, and get covered — all in one place",
		"browsePolicies": "Browse Policies",
		"compare": "Compare",
		"statCompaniesValue": "50+",
		"statCompaniesLabel": "Insurance Companies",
		"statCompaniesChip": "Verified",
		"statPoliciesValue": "200+",
		"statPoliciesLabel": "Active Policies",
		"statPoliciesChip": "This month",
		"statSatisfactionValue": "98%",
		"statSatisfactionLabel": "Customer Satisfaction",
		"browseByType": "Browse by type",
		"topCompanies": "Top Insurance Companies",
		"viewAllCompanies": "View All Companies →",
		"topPolicies": "Top Policies",
		"browseMorePolicies": "Browse More Policies →"
	},
	"companies": {
		"title": "Insurance Companies",
		"subtitle": "Browse and compare Armenia's top insurance providers.",
		"searchPlaceholder": "Search company",
		"searchButton": "Search",
		"allTypes": "All Types",
		"activePolicies": "Active policies: {{count}}",
		"empty": "No companies match your search.",
		"policies": "Policies",
		"noPolicies": "This company has no active policies right now.",
		"reviews": {
			"title": "Customer Reviews",
			"count": "Reviews: {{count}}",
			"noRating": "No reviews yet",
			"subtitle": "Only customers who have bought a policy from this company can rate it.",
			"empty": "No reviews yet.",
			"loginPrompt": "Bought a policy from this company? Log in to rate it.",
			"notEligible": "You can rate this company once you have bought a policy from it.",
			"adminNote": "Reviews are moderated from the admin panel.",
			"adminLink": "Moderate reviews",
			"formTitle": "Rate this company",
			"editTitle": "Your review",
			"editFormTitle": "Edit your review",
			"starsLabel": "Your rating",
			"starOption": "{{count}} out of 5",
			"commentLabel": "Comment (optional)",
			"commentPlaceholder": "What was your experience with this company?",
			"save": "Submit Review",
			"update": "Update Review",
			"edit": "Edit Review",
			"delete": "Delete Review",
			"cancel": "Cancel",
			"hiddenNote": "An administrator has hidden this review. Other visitors don't see it, and it doesn't count toward the rating.",
			"errors": {
				"stars": "Choose a rating from 1 to 5 stars.",
				"commentTooLong": "Keep your comment under {{max}} characters."
			}
		}
	},
	"policy": {
		"maxCoverage": "Max Coverage",
		"duration": "Duration",
		"daysShort": "days",
		"millionSuffix": "M",
		"priceFrom": "from {{amount}}",
		"priceFromMonthly": "from {{amount}}/mo",
		"compare": "Compare +",
		"compareAdded": "✓ Added",
		"compareFull": "Your compare list is full (3/3). Remove one to add another.",
		"compareDifferentType": "You're already comparing a different policy type — clear your list to compare this one instead.",
		"view": "View →"
	},
	"compare": {
		"title": "Compare Policies",
		"subtitle": "Side-by-side comparison of up to 3 insurance policies.",
		"slotsUsed": "Comparing {{count}} of 3",
		"addAPolicy": "Add a policy",
		"buyPolicy": "Buy Policy",
		"viewDetails": "View Details",
		"sectionPricing": "💰 Pricing",
		"sectionCoverage": "🛡️ Coverage",
		"sectionFeatures": "✨ Features",
		"startingPrice": "Starting Price (per month)",
		"startingPriceTravel": "Starting Price (per {{days}} days)",
		"annualTotal": "Annual Total",
		"annualDiscount": "Annual Plan Discount",
		"maxCoverageAmount": "Max Coverage Amount",
		"legendCovered": "covered",
		"legendExcluded": "not covered",
		"legendNotStated": "not stated for this policy",
		"emptyTitle": "No policies selected yet.",
		"emptySubtitle": "Browse policies and tap \"Compare +\" on up to 3 to see them side by side.",
		"emptyCta": "Browse Policies",
		"truncatedNotice": "You selected more than 3 policies — showing the first 3.",
		"droppedNotice": "Some of the policies you selected are no longer available and have been left out.",
		"mixedTypeNotice": "Comparison is limited to one type at a time — showing only your selected {{type}} policies.",
		"removeFromComparison": "Remove {{title}} from comparison"
	},
	"detail": {
		"whatsCovered": "What's Covered",
		"notCovered": "Not Covered",
		"premiumCalculator": "Premium Calculator",
		"calculatorSubtitle": "Every step is shown, so the total is never a black box.",
		"calculationDetails": "Calculation details",
		"currency": "֏",
		"sideNote": "for the selected term",
		"buyPolicy": "Buy Policy",
		"addToCompare": "Add to Compare",
		"loginToBuyHint": "Log in to buy this policy",
		"durationRange": "Duration Range",
		"basePriceMonthly": "Base Price (Monthly)",
		"basePricePerDays": "Base Price (per {{days}} days)",
		"sideNoteMonthly": "per month",
		"sideNoteAnnual": "per year",
		"sideNoteOnce": "paid in full",
		"perks": {
			"recalculated": "Price recalculated server-side at purchase",
			"cancellation": "14-day cancellation"
		},
		"calc": {
			"field": {
				"vehicleAgeBand": "Vehicle age",
				"ageBandHealth": "Age of main insured",
				"chronic": "Chronic condition",
				"ageBandLife": "Age at purchase",
				"smoker": "Smoker",
				"buildingAge": "Building age",
				"securitySystem": "Security system",
				"travellerAge": "Traveller age",
				"duration": "Duration",
				"paymentFrequency": "Payment plan"
			},
			"paymentFrequency": {
				"monthly": "Monthly",
				"annual": "Annual ({{percent}}% off)",
				"once": "Pay in full",
				"annualPlain": "Annual"
			},
			"option": {
				"vehicleAgeBand": {
					"zeroToThree": "0–3 years",
					"fourToTen": "4–10 years",
					"elevenPlus": "11+ years"
				},
				"ageBand": {
					"eighteenToThirty": "18–30",
					"thirtyOneToFortyFive": "31–45",
					"fortySixToSixty": "46–60",
					"sixtyPlus": "60+"
				},
				"buildingAge": {
					"under10": "Under 10 years",
					"tenToThirty": "10–30 years",
					"thirtyPlus": "Over 30 years"
				},
				"travellerAge": {
					"under65": "Under 65",
					"sixtyFivePlus": "65 or over"
				},
				"bool": {
					"yes": "Yes",
					"no": "No"
				}
			},
			"duration": {
				"days": "{{n}} days",
				"month1": "1 month",
				"months3": "3 months",
				"monthsN": "{{n}} months",
				"yearsN": "{{n}} years",
				"months6": "6 months",
				"year1": "1 year",
				"years5": "5 years",
				"years10": "10 years",
				"years20": "20 years"
			},
			"step": {
				"base": "Base price",
				"baseTermMonthly": "per month",
				"baseTermPerDays": "per {{days}} days",
				"duration": "Duration",
				"durationTerm": "{{term}} of cover",
				"durationPerDay": "{{days}} days at the {{baseDays}}-day rate",
				"beforeDiscount": "Price before discount",
				"discount": "Annual payment discount",
				"discountWithPercent": "Annual payment discount ({{percent}}%)",
				"discountEligibleSub": "{{percent}}% off",
				"total": "Total",
				"totalForTerm": "Total for {{term}}",
				"totalForTermSub": "{{count}} × {{amount}} ֏",
				"periodMonthly": "Total per month",
				"periodAnnual": "Total per year",
				"periodOnce": "Total (paid in full)",
				"periodCountSub": "{{count}}× over the full term"
			},
			"formulaNote": "Formula: subtotal = base price × duration factor × risk factors. Annual payment (terms of 1 year or longer only) applies this policy's discount to the subtotal; monthly and paying in full never discount. The total for the whole period is then split evenly across however many monthly or annual payments the term works out to — paying in full is always exactly one payment, for terms under a year. Rounding happens once, at the end, to the nearest whole dram.",
			"hint": {
				"auto": "Older vehicles cost more here — they break down and crash more often, and parts get harder to source.",
				"health": "Family size is already priced into this product, so it isn't a rating input here.",
				"life": "Base price is monthly — a 20-year term is 240 months of cover, payable monthly or once a year, the same way as any shorter term.",
				"property": "Building age and security affect claim risk directly; the coverage amount itself is fixed and already priced in.",
				"travel": "Priced by the day off the 7-day base rate — a 60-day trip costs twice a 30-day one. Paid in full, once, when you buy."
			},
			"durationOf": {
				"days": "{{n}} days",
				"month1": "1 month",
				"months3": "3 months",
				"months6": "6 months",
				"monthsN": "{{n}} months",
				"year1": "1 year",
				"years5": "5 years",
				"years10": "10 years",
				"years20": "20 years",
				"yearsN": "{{n}} years"
			}
		}
	},
	"browse": {
		"title": "Browse Policies",
		"subtitle": "Compare policies from 50+ insurance companies and find the right coverage.",
		"searchPlaceholder": "Search by policy name, company, or type...",
		"empty": "No policies match your filters."
	},
	"filters": {
		"title": "Filters",
		"count": "Found: {{count}}",
		"clear": "Clear",
		"priceRange": "Price Range",
		"coverageAmount": "Coverage",
		"coverageUpTo1M": "Up to 1M",
		"coverage1mTo10m": "1M – 10M",
		"coverage10mPlus": "10M+",
		"minRating": "Rating",
		"duration": "Duration",
		"durationShort": "Short-term (≤ 90 days)",
		"durationAnnual": "Annual (1 year)",
		"durationMulti": "Multi-year",
		"apply": "Filter",
		"reset": "Clear"
	},
	"status": {
		"active": "Active",
		"expired": "Expired",
		"cancelled": "Cancelled",
		"pending": "Pending",
		"completed": "Completed",
		"failed": "Failed",
		"refunded": "Refunded",
		"submitted": "Submitted",
		"reviewing": "Reviewing",
		"approved": "Approved",
		"rejected": "Rejected",
		"draft": "Draft"
	},
	"auth": {
		"loginTitle": "Login",
		"registerTitle": "Create account",
		"email": "Email",
		"password": "Password",
		"firstName": "First Name",
		"lastName": "Last Name",
		"phone": "Phone Number",
		"rememberMe": "Remember me",
		"loginButton": "Log In",
		"registerButton": "Sign Up",
		"noAccount": "Don't have an account?",
		"signUpLink": "Sign up →",
		"haveAccount": "Already have an account?",
		"logInLink": "Log In →",
		"acceptPrefix": "I accept the",
		"termsLink": "terms of service",
		"and": "and",
		"privacyLink": "privacy policy",
		"showPassword": "Show password"
	},
	"checkout": {
		"title": "Payment",
		"confirmationTitle": "Confirmation",
		"paymentMethod": "Payment Method",
		"paymentMethodSub": "Pay securely by credit or debit card.",
		"method": {
			"card": "Credit / Debit",
			"onlineWallet": "Online Wallet",
			"bank_transfer": "Bank Transfer",
			"cash": "Cash"
		},
		"cardholderName": "Cardholder Name",
		"cardNumber": "Card Number",
		"expiry": "Expiry Date",
		"cvv": "CVV",
		"billingInfo": "Billing Information",
		"fullName": "Full Name",
		"country": "Country",
		"city": "City",
		"address": "Address",
		"idDocument": "Passport or ID number",
		"idDocumentHint": "Passport or national ID number of the policyholder.",
		"orderSummary": "Summary",
		"startDate": "Start date",
		"endDate": "End date",
		"duration": "Duration",
		"paymentPlan": "Payment plan",
		"totalForTerm": "For the whole period",
		"payingToday": "Paying today",
		"paidToday": "Paid",
		"nextPayment": "Next payment",
		"pay": "Pay",
		"trustSsl": "SSL Secured",
		"trustRefund": "14-day refund",
		"trustInstant": "Instant policy",
		"termsPrefix": "By completing payment you agree to our",
		"and": "and",
		"confirmedTitle": "You're covered!",
		"confirmedSubtitle": "Your policy has been successfully purchased.",
		"policyReference": "Policy Reference",
		"goToDashboard": "Go to Dashboard",
		"status": "Status",
		"claimResponse": "Claim Response",
		"claimResponseValue": "24 Hours",
		"paymentDate": "Payment date",
		"processing": "Processing…",
		"planOnce": "Paid in full",
		"monthlyInstalment": "Monthly instalment"
	},
	"notFound": {
		"title": "Page not found"
	},
	"validation": {
		"firstNameRequired": "First name is required.",
		"lastNameRequired": "Last name is required.",
		"invalidEmail": "Enter a valid email address.",
		"invalidPhone": "Enter a valid phone number.",
		"passwordMinLength": "Password must be at least 8 characters.",
		"acceptTermsRequired": "You must accept the terms of service and privacy policy.",
		"emailExists": "An account with this email already exists.",
		"passwordRequired": "Password is required.",
		"invalidLogin": "Invalid email or password.",
		"sessionExpired": "Your session expired. Please try again.",
		"tooManyAttempts": "Too many attempts. Please try again in 15 minutes.",
		"countryRequired": "Country is required.",
		"cityRequired": "City is required.",
		"addressRequired": "Address is required.",
		"idDocumentRequired": "Enter a valid passport or ID number.",
		"currentPasswordRequired": "Enter your current password.",
		"currentPasswordIncorrect": "Your current password is incorrect.",
		"passwordMismatch": "Passwords do not match.",
		"cardholderNameRequired": "Cardholder name is required.",
		"cardNumberInvalid": "Enter a valid card number.",
		"cardBrandUnsupported": "We accept Visa, MasterCard, American Express and ArCa cards.",
		"expiryInvalid": "Enter the expiry date as MM / YY.",
		"cvvInvalid": "Enter the 3- or 4-digit CVV.",
		"claimIncidentDateRequired": "Incident date is required.",
		"claimDescriptionRequired": "Description is required.",
		"claimIncidentDateInvalid": "Enter a valid incident date.",
		"claimIncidentDateFuture": "Incident date cannot be in the future.",
		"claimEstimatedAmountInvalid": "Enter a valid estimated claim amount.",
		"claimEstimatedAmountTooLarge": "Estimated amount cannot exceed 500,000,000 ֏.",
		"claimIncidentLocationRequired": "Incident location is required.",
		"claimFileInvalid": "\"{{name}}\" is not a valid image, PDF, Word, Excel, text, audio, or video file.",
		"claimFileEmptyUnknownType": "\"{{name}}\" is empty, and its extension isn't one of the accepted types.",
		"claimFileTooLarge": "One of the selected files is larger than 50MB.",
		"claimMaxDocuments": "A claim can have at most 10 documents.",
		"claimDraftOnlyDraft": "Only a draft claim can be saved as a draft.",
		"claimDraftEmpty": "Add at least one detail (like the incident date) before saving a draft.",
		"claimLocked": "This claim can no longer be edited.",
		"adminCannotEditSelf": "You cannot change your own role or active status.",
		"adminUnknownRole": "Unknown role.",
		"adminUnknownStatus": "Unknown active status."
	},
	"notification": {
		"claim": {
			"approved": "Your \"{{policyTitle}}\" claim has been approved. Reimbursement will be processed within {{days}} business days.",
			"approved_amount": "Your \"{{policyTitle}}\" claim has been approved. {{amount}} will be reimbursed.",
			"reviewing": "Your \"{{policyTitle}}\" claim is under review. We'll be in touch within {{days}} business days.",
			"rejected": "Your \"{{policyTitle}}\" claim has been rejected. The reported damage isn't covered.",
			"submitted": "Your \"{{policyTitle}}\" claim has been submitted and is awaiting review."
		},
		"purchase": {
			"confirmed": "Congratulations — your \"{{policyTitle}}\" policy has been successfully purchased."
		},
		"payment": {
			"annual_received": "Your annual payment for \"{{policyTitle}}\" has been received. Thank you.",
			"instalment_received": "Your payment for \"{{policyTitle}}\" has been completed."
		},
		"welcome": {
			"policy_active": "Welcome to InsureNow. Your \"{{policyTitle}}\" policy is now active."
		},
		"policy": {
			"active_wish": "Your \"{{policyTitle}}\" policy is active. Have a great trip.",
			"expiring_soon": "Your \"{{policyTitle}}\" policy expires in {{days}} days. Please renew.",
			"cancelled_refunded": "Your \"{{policyTitle}}\" policy has been cancelled at your request. Your payment has been refunded."
		},
		"admin": {
			"claim_status_changed": "Your \"{{policyTitle}}\" claim status has changed to: {{status}}."
		}
	},
	"myPolicies": {
		"title": "My Policies",
		"subtitle": "{{count}} policies",
		"searchPlaceholder": "Search by policy number, name or company",
		"empty": "You haven't bought a policy yet.",
		"emptyFiltered": "No policies match your search.",
		"browse": "Browse policies",
		"details": "Details",
		"detailTitle": "Policy Details",
		"coverage": "Coverage",
		"contract": "Contract & Payment",
		"paymentHistory": "Payment History",
		"amount": "Amount",
		"purchasedOn": "Purchased on",
		"instalment": "Instalment",
		"paidSoFar": "Paid so far",
		"ofInstalments": "{{paid}} of {{count}}",
		"remaining": "Remaining",
		"paidInFull": "Paid in full",
		"availableNow": "Available",
		"availableUntil": "until {{date}}",
		"payBy": "Pay by {{date}}",
		"nothingDue": "Nothing further due",
		"nextInstalment": "Next instalment",
		"payNow": "Pay now",
		"payTitle": "Pay Instalment",
		"paySubtitle": "Pay the next instalment on this policy.",
		"payAmount": "Pay {{amount}}",
		"cancel": "Cancel",
		"claimsForPolicy": "Claims for this policy ({{count}})",
		"cancelPolicy": "Cancel Policy",
		"cancelPolicySubtitle": "Stop future payments on this policy. You'll keep coverage until whatever you've already paid for.",
		"cancelPolicyConfirm": "Cancel this policy? You'll keep coverage until {{date}}, then it won't renew.",
		"cancelPolicyConfirmBtn": "Yes, cancel",
		"keepPolicy": "Keep Policy",
		"cancelledNote": "Cancelled — coverage ends {{date}}",
		"policyNumber": "Policy #"
	},
	"claims": {
		"title": "My Claims",
		"subtitle": "{{count}} claims",
		"searchPlaceholder": "Search by claim number or policy",
		"empty": "You haven't submitted any claims yet.",
		"emptyFiltered": "No claims match your search.",
		"clearFilters": "Clear filters",
		"filters": {
			"all": "All",
			"byPolicy": "Showing claims for \"{{policy}}\"."
		},
		"columns": {
			"claimNumber": "Claim #",
			"policy": "Policy",
			"incidentDate": "Incident Date",
			"submitted": "Submitted",
			"estimatedAmount": "Estimated Amount",
			"isDeleted": "Is Deleted"
		},
		"new": {
			"choosePolicy": "Choose the policy this claim is for.",
			"choose": "Choose",
			"noActivePolicies": "You have no active policies to claim against.",
			"changePolicy": "Change policy",
			"relatedPolicy": "Related Policy",
			"formTitle": "Submit a Claim",
			"formIntro": "Fill in the details below. Our team will review and respond within 48 hours.",
			"incidentDetails": "Incident Details",
			"incidentDetailsSub": "Provide accurate information about the incident.",
			"incidentDate": "Incident Date",
			"estimatedAmount": "Estimated Claim Amount (֏)",
			"incidentLocation": "Incident Location",
			"description": "Description of Incident",
			"uploadedFiles": "Uploaded Files",
			"dropHint": "Upload files here, or click to choose",
			"dropFormats": "Images, Documents, Audio, or Video",
			"selectedFiles": "Selected Files",
			"documentsToInclude": "Documents to include",
			"submit": "Submit Claim",
			"saveAsDraft": "Save as Draft",
			"cancel": "Cancel",
			"removeFile": "Remove",
			"checklist": {
				"policeReport": "Police or incident report",
				"photos": "Photos of damage",
				"invoice": "Repair or medical invoice",
				"idCopy": "Driver's license / ID copy",
				"witness": "Witness statements (if any)"
			},
			"editTitle": "Edit Claim",
			"editIntro": "Update the details below. Changes are only allowed before an admin starts reviewing your claim.",
			"update": "Update Claim",
			"currentFiles": "Currently Uploaded",
			"confirmFileRemoval": "The changes made cannot be undone. Update?",
			"confirmAndUpdate": "Yes, update",
			"invalidFileType": "\"{{name}}\" is not an accepted file type."
		},
		"detail": {
			"title": "Claim Details",
			"incidentDescription": "Incident Description",
			"location": "Location",
			"noteFromReviewer": "Administrator's Notes",
			"noFiles": "No files were uploaded with this claim.",
			"download": "Download",
			"policyStatus": "Policy Status",
			"validUntil": "Valid Until",
			"edit": "Edit",
			"delete": "Delete",
			"deleteConfirm": "Delete this claim? This can't be undone.",
			"deleteConfirmBtn": "Yes, delete",
			"withdrawn": "Deleted",
			"draftNotice": "This claim is a draft — finish and submit it when you're ready.",
			"draftNoticeAdmin": "Still being drafted by the customer — nothing to review yet.",
			"adminReview": "Admin Review",
			"submittedBy": "Submitted by",
			"noteLabel": "Note (visible to the customer)",
			"notePlaceholder": "e.g. Approved for 60% coverage — missing repair invoice for the rest.",
			"updateClaim": "Update Claim",
			"deletedOn": "Deleted on {{date}}"
		},
		"fileType": {
			"image": "Image",
			"audio": "Audio",
			"video": "Video",
			"pdf": "PDF Document",
			"excel": "Excel Document",
			"word": "Word Document",
			"text": "Text File",
			"other": "File"
		}
	},
	"admin": {
		"tabs": {
			"dashboard": "Dashboard",
			"users": "Users",
			"companies": "Companies",
			"claims": "Claims"
		},
		"dashboard": {
			"title": "Admin — Dashboard",
			"subtitle": "An overview of the whole platform.",
			"stats": {
				"users": "Users",
				"activePolicies": "Active Policies",
				"pendingClaims": "Pending Claims",
				"revenue": "Revenue"
			}
		},
		"users": {
			"title": "Admin — Users",
			"subtitle": "Every registered account, across every role.",
			"columns": {
				"name": "Name",
				"email": "Email",
				"role": "Role",
				"status": "Status",
				"actions": "Actions"
			},
			"role": {
				"customer": "Customer",
				"admin": "Admin"
			},
			"active": "Active",
			"inactive": "Inactive",
			"save": "Save",
			"self": "This is your account",
			"searchPlaceholder": "Search by name or email",
			"empty": "No users match this filter."
		},
		"companies": {
			"title": "Admin — Companies",
			"subtitle": "Every insurance company listed on InsureNow.",
			"columns": {
				"logo": "Logo",
				"name": "Name",
				"rating": "Rating",
				"reviews": "Reviews",
				"actions": "Actions"
			},
			"edit": "Edit",
			"editTitle": "Edit Company",
			"editSubtitle": "Update this company's details. The Armenian name is required; English and Russian fall back to it until they're filled in.",
			"back": "Back to Companies",
			"fields": {
				"nameAm": "Name (Armenian)",
				"nameEn": "Name (English)",
				"nameRu": "Name (Russian)",
				"rating": "Rating (from customer reviews)",
				"siteUrl": "Website",
				"email": "Email",
				"phone": "Phone",
				"logo": "Logo"
			},
			"currentLogo": "Current logo",
			"removeLogo": "Remove current logo",
			"logoHint": "JPG, PNG, GIF, WEBP, or BMP — up to 2MB.",
			"save": "Save Changes",
			"errors": {
				"logoTooLarge": "That logo is larger than 2 MB.",
				"logoInvalidType": "Choose a JPG, PNG, GIF, WebP or BMP image.",
				"nameRequired": "The Armenian name is required.",
				"tooLong": "That's too long.",
				"invalidUrl": "Enter a valid website address (starting with http:// or https://).",
				"invalidEmail": "Enter a valid email address."
			},
			"ratingHint": "Calculated automatically from visible customer reviews — it can't be edited by hand.",
			"reviews": {
				"title": "Customer Reviews",
				"empty": "This company has no reviews yet.",
				"hide": "Hide",
				"unhide": "Unhide",
				"hidden": "Hidden",
				"visible": "Visible",
				"columns": {
					"author": "Customer",
					"rating": "Rating",
					"comment": "Comment",
					"date": "Date",
					"status": "Status",
					"actions": "Actions"
				}
			}
		},
		"claims": {
			"title": "Admin — Claims",
			"subtitle": "All submitted claims, across every customer.",
			"claimId": "Claim ID",
			"deleted": "Deleted"
		}
	},
	"dashboard": {
		"title": "Dashboard",
		"subtitle": "Here's an overview of your insurance account",
		"stats": {
			"activePolicies": "Active Policies",
			"totalPaid": "Total Paid",
			"approvedClaims": "Approved Claims"
		},
		"myPolicies": {
			"title": "My Policies",
			"viewAll": "View all →",
			"empty": "You haven't bought a policy yet."
		},
		"notifications": {
			"title": "Notifications",
			"viewAll": "View all →",
			"empty": "No notifications yet."
		},
		"recentClaims": {
			"title": "Recent Claims",
			"viewOlder": "View all →",
			"empty": "You haven't submitted any claims yet."
		},
		"payments": {
			"title": "Payment History",
			"viewAll": "View all →",
			"empty": "You haven't made a payment yet."
		}
	},
	"notifications": {
		"title": "Notifications",
		"subtitle": "{{count}} notifications",
		"empty": "No notifications yet.",
		"markRead": "Mark as read"
	},
	"payments": {
		"title": "My Payments",
		"subtitle": "{{count}} payments",
		"searchPlaceholder": "Search by policy number or name",
		"empty": "You haven't made a payment yet.",
		"emptyFiltered": "No payments match your search."
	},
	"profile": {
		"title": "Profile",
		"avatar": {
			"alt": "Profile picture",
			"upload": "Upload picture",
			"change": "Change picture",
			"save": "Save picture",
			"remove": "Remove picture",
			"errors": {
				"tooLarge": "That picture is larger than 2 MB.",
				"invalidType": "Choose a JPG, PNG, GIF or WebP image.",
				"noFile": "Choose a picture first."
			},
			"cancel": "Cancel",
			"removeConfirm": "Remove your profile picture?",
			"removeYes": "Yes, remove",
			"edit": "Edit picture",
			"previewTitle": "New profile picture",
			"previewText": "It will show on your profile and next to your reviews.",
			"removeText": "Your initial will be shown instead."
		},
		"saveChanges": "Save Changes",
		"basicInfo": {
			"title": "Basic Information",
			"subtitle": "Keep your personal details up to date."
		},
		"preferences": {
			"title": "Notification Preferences",
			"subtitle": "Choose what updates you'd like to receive.",
			"save": "Save Preferences",
			"policyRenewal": {
				"title": "Policy renewal reminders",
				"description": "Get notified 30, 14, and 7 days before expiry."
			},
			"claimStatus": {
				"title": "Claim status updates",
				"description": "Be notified when your claim status changes."
			},
			"paymentConfirmation": {
				"title": "Payment confirmations",
				"description": "Receive a confirmation after each successful payment."
			},
			"newPolicyRecommendations": {
				"title": "New policy recommendations",
				"description": "Personalized suggestions based on your profile."
			},
			"promotionalOffers": {
				"title": "Promotional offers",
				"description": "Discounts and special offers from partner companies."
			}
		},
		"password": {
			"title": "Change Password",
			"subtitle": "Choose a new password for your account.",
			"current": "Current Password",
			"new": "New Password",
			"confirm": "Confirm New Password",
			"save": "Change Password"
		},
		"saved": "Changes saved.",
		"passwordChanged": "Password changed."
	},
	"errorPage": {
		"title": "Something went wrong"
	},
	"legal": {
		"privacy": {
			"title": "Privacy Policy",
			"heroSubtitle": "We take your privacy seriously. This policy explains how we collect, use, and protect your personal information.",
			"updated": "Last updated: {{date}}",
			"s1Heading": "1. Information We Collect",
			"s1Intro": "We collect information you provide directly when creating an account, purchasing a policy, or submitting a claim. This includes:",
			"s1Item1": "Personal identification information (name, email, phone number, date of birth)",
			"s1Item2": "Payment information (processed securely — we never store full card numbers)",
			"s1Item3": "Policy and claim details you submit through our platform",
			"s1Item4": "Documents you upload in connection with a claim",
			"s1Item5": "Communication records when you contact our support team",
			"s2Heading": "2. How We Use Your Information",
			"s2Intro": "We use your information to provide, improve, and personalize our services. Specifically:",
			"s2Item1": "To process policy purchases and payments",
			"s2Item2": "To review and manage insurance claims",
			"s2Item3": "To send notifications about your policies and account",
			"s2Item4": "To comply with legal and regulatory obligations",
			"s2Item5": "To improve our platform based on usage patterns",
			"s3Heading": "3. Data Sharing",
			"s3Body": "We share your data only with the insurance companies you choose to purchase policies from, and with trusted service providers who help us operate the platform (e.g. payment processors). We never sell your personal data.",
			"s4Heading": "4. Data Security",
			"s4Body": "We implement industry-standard security measures including 256-bit SSL encryption, secure data storage, and regular security audits to protect your personal information.",
			"s5Heading": "5. Cookies",
			"s5Body": "We use cookies to keep you logged in, remember your preferences, and understand how users navigate our site. You can disable cookies in your browser settings, though some features may not work correctly.",
			"s6Heading": "6. Your Rights",
			"s6Intro": "You have the right to access, correct, or delete your personal data at any time. You can manage most of this from your Profile Settings page, or contact us directly.",
			"s6Item1": "Right to access your data",
			"s6Item2": "Right to correct inaccurate data",
			"s6Item3": "Right to delete your account and data",
			"s6Item4": "Right to data portability",
			"s7Heading": "7. Contact Us",
			"s7Body": "If you have questions about this privacy policy, contact our Data Protection team at privacy@insurenow.am or through our Contact page."
		},
		"terms": {
			"title": "Terms of Service",
			"heroSubtitle": "These terms govern your use of InsureNow. By using our platform, you agree to the terms below.",
			"updated": "Last updated: {{date}}",
			"s1Heading": "1. Acceptance of Terms",
			"s1Body": "By creating an account, browsing policies, or purchasing coverage through InsureNow, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree, please do not use the platform.",
			"s2Heading": "2. Using InsureNow",
			"s2Body": "InsureNow is a marketplace that lets you compare insurance policies from partner companies, calculate premiums, purchase coverage, and submit claims. We are not an insurer ourselves — each policy is issued by the insurance company shown on its details page, and that company is responsible for underwriting and paying claims.",
			"s3Heading": "3. Policy Purchases & Payments",
			"s3Intro": "When you buy a policy through InsureNow:",
			"s3Item1": "The price shown at checkout is recalculated on our servers immediately before payment — it is never taken as-is from your browser.",
			"s3Item2": "Payments are processed securely; we never store your full card number.",
			"s3Item3": "Some policies can be paid monthly, annually, or in one payment, as shown on the policy's detail page.",
			"s4Heading": "4. Claims",
			"s4Body": "You may submit a claim against any active policy you've purchased. Our team reviews claims and responds within 48 hours where possible. Approving or rejecting a claim, and the amount reimbursed, is determined by the terms of that specific policy and the documentation you provide.",
			"s5Heading": "5. Cancellations & Refunds",
			"s5Intro": "You can cancel most policies from your Policies page:",
			"s5Item1": "Coverage continues until the end of whatever period you've already paid for.",
			"s5Item2": "Cancelling stops future payments — it does not retroactively refund periods already covered.",
			"s5Item3": "Some policies allow a refund within 14 days of purchase if no claim has been made; check the policy's terms.",
			"s6Heading": "6. Limitation of Liability",
			"s6Body": "InsureNow provides the platform connecting you with insurance companies but is not a party to the insurance contract itself. To the extent permitted by law, InsureNow is not liable for an insurance company's decision to approve, reduce, or reject a claim.",
			"s7Heading": "7. Changes to These Terms",
			"s7Body": "We may update these terms from time to time. Continuing to use InsureNow after a change means you accept the updated terms. Material changes will be announced on this page.",
			"s8Heading": "8. Contact Us",
			"s8Body": "Questions about these terms? Reach out through our Contact page or email legal@insurenow.am."
		},
		"about": {
			"title": "About InsureNow",
			"heroSubtitle": "Armenia's insurance marketplace — built to make comparing and buying insurance simple.",
			"missionHeading": "Our Mission",
			"missionBody": "Insurance shouldn't require a broker, a phone call, and three days of waiting. InsureNow lets you compare real policies from Armenia's insurance companies, see exactly how your premium is calculated, and buy coverage online — in minutes, not days.",
			"whatWeDoHeading": "What We Do",
			"whatWeDoIntro": "InsureNow brings together policies across every major type of coverage, so you can:",
			"whatWeDoItem1": "Compare auto, health, life, property, and travel policies side by side",
			"whatWeDoItem2": "See a transparent, step-by-step breakdown of how your premium is calculated",
			"whatWeDoItem3": "Purchase a policy and pay monthly, annually, or in full",
			"whatWeDoItem4": "Submit and track claims directly from your account",
			"whyHeading": "Why InsureNow",
			"whyBody": "We don't sell insurance ourselves — we connect you with the companies that do, and we recalculate every price on our own servers before you pay, so what you see is what you get."
		},
		"contact": {
			"title": "Contact Us",
			"heroSubtitle": "Have a question about a policy, a claim, or your account? We're here to help.",
			"emailLabel": "Email",
			"email": "support@insurenow.am",
			"phoneLabel": "Phone",
			"phone": "+374 10 123 456",
			"addressLabel": "Address",
			"address": "Teryan 105, Yerevan, Armenia",
			"hoursLabel": "Support Hours",
			"hours": "Monday – Friday, 9:00 – 18:00 (AMT)",
			"note": "For claim-specific questions, include your claim number so we can help faster."
		}
	}
};
