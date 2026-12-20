# APEX shared JAMB / WAEC syllabus sources

Reviewed 20 December 2026. The archive is an APEX study outline for Nigerian candidates, with 9 subjects, 106 topics and 436 subtopics. It groups overlapping material and flags selected board-specific preparation such as WASSCE essay and practical work and the UTME prescribed reading text. It does not reproduce either board's syllabus, prescribe a WASSCE registration combination, or cover every examined subject.

JAMB documents were downloaded from the subject PDF files linked by the [official IBASS portal](https://ibass.jamb.gov.ng/syllabus). The WAEC subject names were checked against the [official 2027 First Series subject list](https://registration.waecdirect.org/Home/AvailableSubjects) and the [WAEC Nigeria e-learning resource directory](https://www.waeconline.org.ng/e-learning/). The detailed WAEC references below are third-party copies. WAEC Nigeria's historical syllabus ZIP returned HTTP 404 on both official hostnames. WAEC Nigeria says detailed syllabuses are made available through its [registration website](https://waecnigeria.org/node/30). A current first-party detailed WASSCE set is still needed to confirm the outline before advertising it as official coverage.

| APEX subject | Topics | JAMB IBASS PDF | Detailed WASSCE reference, third-party mirror |
| --- | ---: | --- | --- |
| English Language | 7 | [Use of English](https://ibass.jamb.gov.ng/static/media/Use%20of%20English.d103d53b91e0ef776e71.pdf) | [English Language](https://waecsyllabus.com/english-language/) |
| Mathematics | 14 | [Mathematics](https://ibass.jamb.gov.ng/static/media/MATHS%20SYLLABUS.e38b5e51e2f2c5eb7b9e.pdf) | [General Mathematics](https://waecsyllabus.com/mathematics/) |
| Physics | 16 | [Physics](https://ibass.jamb.gov.ng/static/media/Physics%20edited.65b8f641c277efa3d4c8.pdf) | [Physics](https://waecsyllabus.com/physics/) |
| Chemistry | 14 | [Chemistry](https://ibass.jamb.gov.ng/static/media/new%20chemistry%20syllabus.25c24aa179ca0b233009.pdf) | [Chemistry](https://waecsyllabus.com/chemistry/) |
| Biology | 13 | [Biology](https://ibass.jamb.gov.ng/static/media/Biology.bd7e130486cb35dbf263.pdf) | [Biology](https://waecsyllabus.com/biology/) |
| Economics | 12 | [Economics](https://ibass.jamb.gov.ng/static/media/Economics.56553ef311a8b02d297f.pdf) | [Economics](https://waecsyllabus.com/economics/) |
| Commerce | 10 | [Commerce](https://ibass.jamb.gov.ng/static/media/Commerce.08a92f82b2004caa2aab.pdf) | [Commerce](https://waecsyllabus.com/commerce/) |
| Government | 10 | [Government](https://ibass.jamb.gov.ng/static/media/Government%20edited.be398a8c7318249b100b.pdf) | [Government](https://waecsyllabus.com/government/) |
| Geography | 10 | [Geography](https://ibass.jamb.gov.ng/static/media/Geography%20syllabus.8ef3afc8ec815f524e93.pdf) | [Geography](https://waecsyllabus.com/geography/) |

## Import status

The [shared syllabus archive](../data/jamb-waec-syllabus.json) was imported into an isolated local MongoDB alongside the four existing OAU subjects. Authenticated API calls verified that all nine shared subjects appear in the programme catalogue and that students can preview, save and retrieve subject selections across science, language and social science combinations. Re-importing the same archive preserved all 106 topic IDs. No deployed MongoDB connection was configured in the workspace.
