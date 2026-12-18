// Demo data. All dates are relative to "now" (Karachi time) so the demo always looks current.
// No usability lab data is seeded: those results must come from real participants.
import { hashPassword, randomTicketCode, pktAt } from './util.js';

const PASSWORD = 'demo1234';

// Deterministic pseudo-random numbers so every reset produces the same demo shape.
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAFF = [
  { key: 'student', name: 'Ayesha Khan', email: 'student@bukc.demo', role: 'student', department: 'Computer Science' },
  { key: 'cs', name: 'Computer Science Society', email: 'organiser@bukc.demo', role: 'organiser', department: 'Computer Science' },
  { key: 'admin', name: 'Student Affairs', email: 'admin@bukc.demo', role: 'admin', department: 'All' },
  { key: 'careers', name: 'Career Services Office', email: 'careers@bukc.demo', role: 'organiser', department: 'All' },
  { key: 'ieee', name: 'IEEE BUKC Student Branch', email: 'ieee@bukc.demo', role: 'organiser', department: 'Electrical Engineering' },
  { key: 'literary', name: 'Literary & Debating Society', email: 'literary@bukc.demo', role: 'organiser', department: 'Humanities' },
  { key: 'sports', name: 'Sports Society', email: 'sports@bukc.demo', role: 'organiser', department: 'All' },
];

const STUDENT_NAMES = [
  'Muhammad Ahmed Raza', 'Fatima Zahra', 'Hassan Ali Shah', 'Zainab Siddiqui', 'Bilal Qureshi',
  'Mahnoor Iqbal', 'Usman Tariq', 'Hira Baig', 'Abdullah Farooq', 'Areeba Hussain',
  'Saad Memon', 'Iqra Javed', 'Hamza Sheikh', 'Maryam Abbasi', 'Talha Ansari',
  'Sana Mirza', 'Danish Khan', 'Rabia Noor', 'Faizan Malik', 'Laiba Akhtar',
  'Arsalan Chaudhry', 'Mehwish Soomro', 'Shayan Rizvi', 'Noor ul Ain Butt', 'Owais Jamali',
  'Kinza Rehman',
];
const STUDENT_DEPTS = ['Computer Science', 'Software Engineering', 'Management Sciences', 'Electrical Engineering', 'Humanities'];

// offset = days from today; times are Karachi local. `others` = seats taken by other students.
// demo: what Ayesha (the demo student) holds on this event.
export const EVENTS = [
  {
    key: 'react', org: 'cs', title: 'Intro to React Workshop', category: 'workshop', department: 'Computer Science',
    venue: 'a-lab3', offset: 2, start: [14, 0], end: [17, 0], capacity: 40, others: 25, demo: 'confirmed',
    speaker: 'Hamza Siddiqui, Frontend Engineer',
    summary: 'Build your first React components and a small working app in three hands-on hours.',
    description: 'We start from a blank Vite project and build a campus events list using components, props and state. Bring a laptop with Node.js 20 or newer installed; lab PCs are available if you need one. Basic HTML, CSS and JavaScript knowledge is expected.',
  },
  {
    key: 'cv', org: 'careers', title: 'Career Fair Prep: CV Clinic', category: 'career', department: 'All',
    venue: 'lib-hall', offset: 3, start: [11, 0], end: [13, 0], capacity: 20, others: 20, waitlistOthers: 1, demo: 'waitlisted',
    speaker: 'Sadia Naqvi, Career Counsellor',
    summary: 'One-to-one CV feedback from Career Services before next month\'s career fair.',
    description: 'Bring a printed or digital copy of your CV and get individual feedback from the Career Services team. We cover layout, how to describe projects and internships, and the mistakes recruiters reject on sight. Seats are limited so that every student gets at least ten minutes of review.',
  },
  {
    key: 'futsal', org: 'sports', title: 'Inter-department Futsal', category: 'sports', department: 'All',
    venue: 'sports-ground', offset: 4, start: [15, 30], end: [19, 0], capacity: 64, others: 18,
    speaker: '',
    summary: 'Eight department teams, one knockout futsal tournament on the main ground.',
    description: 'Register individually and the Sports Society will place you in your department\'s squad; captains will contact players the day before. Matches are 2 x 12 minutes with rolling substitutions. Wear proper sports shoes; bibs and balls are provided.',
  },
  {
    key: 'cyber', org: 'ieee', title: 'Cyber Security Awareness Seminar', category: 'seminar', department: 'All',
    venue: 'auditorium-main', offset: 5, start: [10, 0], end: [12, 0], capacity: 300, others: 21, demo: 'confirmed',
    speaker: 'Dr. Imran Haider, Assistant Professor, Computer Science',
    summary: 'Spot phishing, secure your accounts and protect your banking apps.',
    description: 'A practical session on phishing, password hygiene and securing social media and mobile banking apps. It includes live examples of scam messages that target Pakistani students and how to report them. Open to all departments; no technical background needed.',
  },
  {
    key: 'mushaira', org: 'literary', title: 'Urdu Mushaira Night', category: 'cultural', department: 'Humanities',
    venue: 'cafe-lawn', offset: 6, start: [19, 0], end: [21, 30], capacity: 200, others: 15,
    speaker: 'Student poets and invited guests',
    summary: 'An evening of ghazal and nazm recitation on the Cafeteria Lawn.',
    description: 'Student poets and invited guests recite ghazals and nazms under the lights on the Cafeteria Lawn. Students who wish to recite can submit two original pieces to the Literary Society by the day before. Chai and refreshments are served during the interval.',
  },
  {
    key: 'ai', org: 'cs', title: 'AI in Healthcare Talk', category: 'seminar', department: 'Computer Science',
    venue: 'a-seminar', offset: 7, start: [12, 0], end: [13, 30], capacity: 60, others: 20,
    speaker: 'Dr. Sana Javaid, AI Researcher',
    summary: 'How machine learning reads X-rays, triages patients and where it still fails.',
    description: 'The talk covers how machine learning is used to read X-rays, triage patients and predict hospital load, with examples from hospitals in Pakistan. The speaker will explain what data these systems need and the common ways they go wrong. The last 20 minutes are for questions and final-year project ideas.',
  },
  {
    key: 'figma', org: 'cs', title: 'Figma for Beginners', category: 'workshop', department: 'Software Engineering',
    venue: 'a-lab3', offset: 8, start: [14, 0], end: [16, 30], capacity: 30, others: 24,
    speaker: 'Ali Raza, Product Designer',
    summary: 'Frames, auto layout, components and clickable prototypes in one afternoon.',
    description: 'Learn frames, auto layout, components and clickable prototypes by designing a simple mobile app screen. You only need a free Figma account; the lab PCs run Figma in the browser. Useful for HCI coursework and FYP prototyping.',
  },
  {
    key: 'arduino', org: 'ieee', title: 'Arduino Basics: Build a Line Follower', category: 'workshop', department: 'Electrical Engineering',
    venue: 'c-electronics', offset: 9, start: [10, 0], end: [13, 0], capacity: 24, others: 14,
    speaker: 'Engr. Waqas Ahmed, Lab Engineer',
    summary: 'Wire sensors and motors, then program an Arduino robot to follow a track.',
    description: 'Work in pairs to wire IR sensors and a motor driver, then program an Arduino Uno to follow a black track. All kits are provided and must be returned at the end. Please note that Electronics Lab C-204 is on the second floor of Block C, which has no lift.',
  },
  {
    key: 'git', org: 'cs', title: 'Git & GitHub Crash Course', category: 'workshop', department: 'Software Engineering',
    venue: 'a-lab3', offset: 10, start: [15, 0], end: [17, 0], capacity: 40, others: 12,
    speaker: 'Bilal Ahmed, Software Engineer',
    summary: 'Commits, branches, pull requests and your first merge conflict.',
    description: 'Learn commit, branch, merge and pull requests by contributing to a shared practice repository. We will resolve a merge conflict together so it stops being scary. Bring a laptop with Git installed and a GitHub account.',
  },
  {
    key: 'pitch', org: 'careers', title: 'Startup Pitch Practice', category: 'career', department: 'Management Sciences',
    venue: 'b-305', offset: 11, start: [13, 0], end: [15, 0], capacity: 30, others: 9,
    speaker: 'Faraz Hussain, Incubation Manager',
    summary: 'Five minutes to pitch, five minutes of honest feedback from a panel.',
    description: 'Teams get five minutes to pitch their startup idea and five minutes of feedback from a panel of faculty and alumni founders. Slides are optional but a clear problem statement is not. The three strongest teams will be invited to interview for the incubation centre\'s next cohort.',
  },
  {
    key: 'mock', org: 'careers', title: 'Mock Interviews with Alumni', category: 'career', department: 'All',
    venue: 'b-112', offset: 12, start: [10, 0], end: [14, 0], capacity: 25, others: 17,
    speaker: 'BUKC alumni from software, banking and telecom',
    summary: 'A 20-minute practice interview with written feedback from an alumnus.',
    description: 'Book a 20-minute mock interview with a BUKC graduate working in software, banking or telecom. You receive written feedback on your answers, body language and technical preparation. Dress as you would for a real interview and bring your CV.',
  },
  {
    key: 'debate', org: 'literary', title: 'Debating Society Open Trials', category: 'society', department: 'All',
    venue: 'b-112', offset: 13, start: [16, 0], end: [18, 0], capacity: 50, others: 11,
    speaker: '',
    summary: 'Trials for the English and Urdu debating squads.',
    description: 'Trials for the university\'s English and Urdu debating squads ahead of the inter-university season. Each candidate speaks for three minutes on a motion given fifteen minutes in advance. No experience is required; judges look for clear arguments and composure.',
  },
  {
    key: 'blood', org: 'admin', title: 'Blood Donation Drive', category: 'society', department: 'All',
    venue: 'medical-centre', offset: 14, start: [9, 0], end: [15, 0], capacity: 80, others: 16,
    speaker: 'Medical Centre staff with a registered blood bank',
    summary: 'Donate blood at the Medical Centre; each donation takes about 30 minutes.',
    description: 'Donate blood at the Medical Centre with staff from a registered blood bank. Donors must be 18 or older, weigh at least 50 kg and should eat a proper breakfast before coming. Each donation takes about 30 minutes including a short health check and refreshments.',
  },
  {
    key: 'powerbi', org: 'careers', title: 'Power BI for Business Students', category: 'workshop', department: 'Management Sciences',
    venue: 'b-305', offset: 15, start: [11, 0], end: [13, 30], capacity: 30, others: 13,
    speaker: 'Mehreen Aslam, Data Analyst',
    summary: 'Turn a sales spreadsheet into an interactive dashboard.',
    description: 'Turn a sales spreadsheet into an interactive dashboard with charts, slicers and simple DAX measures. Lab laptops have Power BI Desktop installed; personal laptops must run Windows. Helpful for marketing, finance and supply chain courses.',
  },
  {
    key: 'tt', org: 'sports', title: 'Table Tennis Singles Tournament', category: 'sports', department: 'All',
    venue: 'sports-ground', offset: 17, start: [14, 0], end: [18, 0], capacity: 32, others: 20,
    speaker: '',
    summary: 'Knockout singles in men\'s and women\'s categories at the Sports Complex.',
    description: 'A knockout singles tournament with separate men\'s and women\'s categories. Matches are best of three games to 11 points, and the draw is published the evening before. Paddles are available, but you are welcome to bring your own.',
  },
  {
    key: 'fyp', org: 'ieee', title: 'Final Year Project Showcase', category: 'career', department: 'All',
    venue: 'auditorium-main', offset: 19, start: [10, 0], end: [15, 0], capacity: 250, others: 25,
    speaker: 'Industry judging panel',
    summary: 'Working demos from final-year CS, SE and EE teams, judged by industry guests.',
    description: 'Final-year teams from Computer Science, Software Engineering and Electrical Engineering present working demos of their projects. Industry guests judge in three tracks and some teams will be shortlisted for internships. Juniors are encouraged to come and look for FYP ideas and supervisors.',
  },
  // Added 14 Dec 2026 to give the board and filters more variety.
  {
    key: 'freelance', org: 'careers', title: 'Freelancing 101: Fiverr & Upwork', category: 'career', department: 'All',
    venue: 'lib-hall', offset: 1, start: [11, 0], end: [13, 0], capacity: 30, others: 26,
    speaker: 'Rida Kamal, Top Rated freelancer',
    summary: 'Set up a profile that wins clients, price your first gigs and get paid safely.',
    description: 'A practical walkthrough of starting on Fiverr and Upwork as a student: writing a profile and portfolio that clients trust, pricing your first gigs, and avoiding common scams. The session also covers receiving payments in Pakistan through Payoneer and bank transfers. Bring a laptop if you want to start your profile during the session.',
  },
  {
    key: 'photowalk', org: 'literary', title: 'Campus Photography Walk', category: 'society', department: 'All',
    venue: 'cafe-lawn', offset: 1, start: [16, 30], end: [18, 0], capacity: 25, others: 14,
    speaker: 'Photography Club mentors',
    summary: 'Golden-hour photo walk around campus. Any phone camera is welcome.',
    description: 'Meet at the Cafeteria Lawn for a guided golden-hour walk around campus. Mentors share simple composition and lighting tips that work on any phone camera. The best shots will be shown on the society\'s page, credited to you.',
  },
  {
    key: 'qawwali', org: 'literary', title: 'Qawwali Night', category: 'cultural', department: 'All',
    venue: 'cafe-lawn', offset: 2, start: [19, 0], end: [21, 30], capacity: 250, others: 23,
    speaker: 'Invited qawwali party with student performers',
    summary: 'An evening of classic qawwali under the lights on the Cafeteria Lawn.',
    description: 'An invited qawwali party performs classics alongside student singers. Seating is on the lawn with chairs at the front for anyone who needs them. Food stalls run by student societies are open throughout the evening.',
  },
  {
    key: 'aws', org: 'cs', title: 'Cloud Computing with AWS: Hands-on Lab', category: 'workshop', department: 'Computer Science',
    venue: 'a-lab3', offset: 3, start: [9, 30], end: [12, 30], capacity: 24, others: 24, waitlistOthers: 2,
    speaker: 'Kashif Mehmood, Cloud Engineer',
    summary: 'Launch a server, host a website and set a budget alarm, all on the free tier.',
    description: 'Create a free-tier AWS account, launch an EC2 instance, host a static website on S3 and set a billing alarm so you never get a surprise bill. Each step is done on your own account with guidance. Bring a debit card for account verification; nothing will be charged if you follow the steps.',
  },
  {
    key: 'robotics', org: 'ieee', title: 'Robotics Club Demo Day', category: 'society', department: 'Electrical Engineering',
    venue: 'c-workshop', offset: 4, start: [12, 0], end: [14, 0], capacity: 80, others: 19,
    speaker: 'IEEE BUKC robotics team',
    summary: 'See drones, robot arms and a sumo-bot battle, then join a build team.',
    description: 'The robotics team shows its drones, a 3D-printed robot arm and a sumo-bot battle in the ground-floor workshop of Block C. Members explain how each project was built and what skills new members need. Sign-ups for next semester\'s build teams open at the end.',
  },
  {
    key: 'cricket', org: 'sports', title: 'Cricket: Faculty vs Students', category: 'sports', department: 'All',
    venue: 'sports-ground', offset: 6, start: [15, 0], end: [18, 30], capacity: 150, others: 21,
    speaker: '',
    summary: 'The annual 20-over match. Come and support your side.',
    description: 'The annual 20-over friendly between a faculty XI and the student team, selected in last week\'s trials. Register to get a seat in the stands and a free drink at the break. Players should report to the Sports Complex an hour before the start.',
  },
  // Awaiting admin review.
  {
    key: 'hackathon', org: 'cs', status: 'pending', title: 'Hackathon Kickoff: 24-Hour Build Challenge', category: 'workshop',
    department: 'Computer Science', venue: 'lib-hall', offset: 16, start: [9, 0], end: [12, 0], capacity: 120, others: 0,
    speaker: 'Computer Science Society core team',
    summary: 'Form teams, hear the problem statements and start the 24-hour build.',
    description: 'The kickoff covers rules, judging criteria and three problem statements from local partners. Teams of up to four can form on the spot; solo students will be matched with a team. Building continues in Lab 3 until the next morning.',
  },
  // Rejected example so the organiser dashboard shows that state.
  {
    key: 'gaming', org: 'cs', status: 'rejected', title: 'Late Night Gaming Tournament', category: 'society',
    department: 'All', venue: 'cafe-lawn', offset: 10, start: [21, 0], end: [23, 30], capacity: 64, others: 0,
    rejectReason: 'Campus closes at 9 pm on weekdays. Please choose an earlier time or a weekend slot.',
    speaker: '',
    summary: 'FIFA and Tekken brackets on the big screen.',
    description: 'Open brackets for FIFA and Tekken on a projector screen. Bring your own controller if you have one. Winners receive society merchandise.',
  },
  // Past events (for attended tickets and ratings).
  {
    key: 'python', org: 'cs', title: 'Python for Data Analysis', category: 'workshop', department: 'Computer Science',
    venue: 'a-lab3', offset: -6, start: [14, 0], end: [17, 0], capacity: 40, others: 24, demo: 'attended', past: true,
    feedbackCount: 12, speaker: 'Usman Ghani, Data Engineer',
    summary: 'Clean, explore and chart real data with pandas and Matplotlib.',
    description: 'Hands-on introduction to pandas: loading CSV files, cleaning missing values, grouping and plotting. We used a public dataset of Karachi weather readings. Notebooks were shared after the session.',
  },
  {
    key: 'mental', org: 'admin', title: 'Mental Health Awareness Session', category: 'seminar', department: 'All',
    venue: 'a-seminar', offset: -4, start: [11, 0], end: [12, 30], capacity: 60, others: 18, past: true,
    feedbackCount: 9, speaker: 'Ms. Amna Farooqui, Clinical Psychologist',
    summary: 'Managing exam stress and knowing when and where to ask for help.',
    description: 'A clinical psychologist talked about exam stress, sleep and burnout, and how to support a friend who is struggling. The session explained the free counselling service available through Student Affairs. Questions could be submitted anonymously.',
  },
  {
    key: 'fair', org: 'literary', title: 'Welcome Week Society Fair', category: 'society', department: 'All',
    venue: 'cafe-lawn', offset: -12, start: [10, 0], end: [16, 0], capacity: 300, others: 24, past: true,
    feedbackCount: 14, speaker: '',
    summary: 'Meet every society on campus and sign up in one place.',
    description: 'All student societies set up stalls on the Cafeteria Lawn to meet new students. Visitors could sign up, watch short performances and join a campus treasure hunt. Society heads collected contact details for their first meetings.',
  },
  // Presentation events start at least ten days after a fresh seed.
  {
    key: "sql-for-student-projects", org: "cs", title: "SQL for Student Projects", category: "workshop", department: "Computer Science",
    venue: "a-lab3", offset: 11, start: [14, 0], end: [15, 30], capacity: 35, others: 0,
    speaker: '',
    summary: "Build joins and reports using a sample campus database.",
    description: "Bring a laptop or use a lab PC. The session covers joins, grouping, and debugging queries in SQLite.",
  },
  {
    key: "linkedin-profile-clinic", org: "careers", title: "LinkedIn Profile Clinic", category: "career", department: "All",
    venue: "lib-hall", offset: 12, start: [11, 0], end: [12, 30], capacity: 40, others: 0,
    speaker: '',
    summary: "Polish your profile for internship applications.",
    description: "Bring a draft headline and project description for peer feedback. Career advisers will share examples from student profiles.",
  },
  {
    key: "volleyball-skills-session", org: "sports", title: "Volleyball Skills Session", category: "sports", department: "All",
    venue: "sports-ground", offset: 13, start: [15, 0], end: [16, 30], capacity: 32, others: 0,
    speaker: '',
    summary: "Practise serving, passing, and team rotation.",
    description: "Beginners are welcome. Wear sports shoes and bring a water bottle for drills and a short practice match.",
  },
  {
    key: "campus-short-film-screening", org: "literary", title: "Campus Short Film Screening", category: "cultural", department: "All",
    venue: "auditorium-main", offset: 14, start: [16, 0], end: [17, 30], capacity: 120, others: 0,
    speaker: '',
    summary: "Watch student-made short films and meet their creators.",
    description: "Stay for a discussion on filming, editing, and making a short film with equipment you already have.",
  },
  {
    key: "build-a-sensor-dashboard", org: "ieee", title: "Build a Sensor Dashboard", category: "workshop", department: "Electrical Engineering",
    venue: "c-electronics", offset: 15, start: [11, 0], end: [12, 30], capacity: 24, others: 0,
    speaker: '',
    summary: "Display readings from a temperature sensor in a dashboard.",
    description: "Work in pairs to read measurements, plot live values, and compare results. The lab will provide components.",
  },
  {
    key: "internship-search-q-a", org: "careers", title: "Internship Search Q&A", category: "seminar", department: "All",
    venue: "a-seminar", offset: 16, start: [12, 0], end: [13, 30], capacity: 60, others: 0,
    speaker: '',
    summary: "Ask recent interns how they found and applied for placements.",
    description: "The panel will cover application timelines, preparing work samples, and questions to ask during interviews.",
  },
  {
    key: "book-swap-and-reading-circle", org: "literary", title: "Book Swap and Reading Circle", category: "society", department: "All",
    venue: "lib-hall", offset: 17, start: [14, 0], end: [15, 30], capacity: 35, others: 0,
    speaker: '',
    summary: "Swap a book and share something you enjoyed reading.",
    description: "Bring a book you are willing to exchange or come along for the discussion. Urdu and English titles are welcome.",
  },
  {
    key: "accessible-web-design-lab", org: "cs", title: "Accessible Web Design Lab", category: "workshop", department: "Software Engineering",
    venue: "a-lab3", offset: 18, start: [13, 0], end: [14, 30], capacity: 36, others: 0,
    speaker: '',
    summary: "Check a web page for common accessibility barriers.",
    description: "Use keyboard navigation, browser tools, and contrast checks to review a sample website and improve its forms.",
  },
  {
    key: "badminton-doubles-meetup", org: "sports", title: "Badminton Doubles Meetup", category: "sports", department: "All",
    venue: "sports-ground", offset: 19, start: [15, 0], end: [16, 30], capacity: 24, others: 0,
    speaker: '',
    summary: "Play short doubles matches and meet campus players.",
    description: "Register with or without a partner. The Sports Society will pair players and rotate teams between games.",
  },
  {
    key: "urdu-calligraphy-studio", org: "literary", title: "Urdu Calligraphy Studio", category: "cultural", department: "All",
    venue: "b-112", offset: 20, start: [14, 0], end: [15, 30], capacity: 25, others: 0,
    speaker: '',
    summary: "Learn basic strokes and make a handwritten keepsake.",
    description: "Materials are provided. Start with practice letters and finish with a short phrase of your choice.",
  },
  {
    key: "portfolio-feedback-roundtable", org: "careers", title: "Portfolio Feedback Roundtable", category: "career", department: "All",
    venue: "b-305", offset: 21, start: [13, 0], end: [14, 30], capacity: 30, others: 0,
    speaker: '',
    summary: "Get feedback on how you present your projects.",
    description: "Bring one project as a PDF, website, or printed page. Reviewers will give feedback on the story, evidence, and layout.",
  },
  {
    key: "renewable-energy-on-campus", org: "ieee", title: "Renewable Energy on Campus", category: "seminar", department: "All",
    venue: "a-seminar", offset: 22, start: [11, 0], end: [12, 30], capacity: 55, others: 0,
    speaker: '',
    summary: "Explore where solar power could serve campus needs.",
    description: "Discuss how to estimate energy demand, compare installation options, and plan a small feasibility study.",
  },
  {
    key: "student-tech-society-open-house", org: "ieee", title: "Student Tech Society Open House", category: "society", department: "All",
    venue: "c-workshop", offset: 23, start: [12, 0], end: [13, 30], capacity: 70, others: 0,
    speaker: '',
    summary: "Meet project teams and try their demo stations.",
    description: "Talk with team leads about build nights, beginner roles, and how to join a project this semester.",
  },
  {
    key: "mobile-app-prototyping-lab", org: "cs", title: "Mobile App Prototyping Lab", category: "workshop", department: "Software Engineering",
    venue: "a-lab3", offset: 24, start: [14, 0], end: [15, 30], capacity: 32, others: 0,
    speaker: '',
    summary: "Turn a student service idea into a clickable prototype.",
    description: "Sketch a short user flow, create linked screens, then ask another group to try the prototype and give feedback.",
  },
  {
    key: "campus-open-mic", org: "literary", title: "Campus Open Mic", category: "cultural", department: "All",
    venue: "cafe-lawn", offset: 25, start: [17, 0], end: [18, 30], capacity: 100, others: 0,
    speaker: '',
    summary: "Share poetry, music, or a short story at the Cafeteria Lawn.",
    description: "Sign up for a five-minute performance slot at the venue or reserve a seat to watch.",
  },
];

const COMMENTS = {
  5: ['Very hands-on and the pace was right.', 'Best session I have attended this semester.', 'Clear explanations and useful examples.', 'Well organised, started on time.'],
  4: ['Good content, would have liked more time for questions.', 'Useful overall. The room was a bit warm.', 'Helpful, though the first part was slow.', ''],
  3: ['Okay session but it was hard to hear at the back.', 'Too much theory for my liking.', ''],
};

export function seed(db) {
  const rand = mulberry32(20261128);
  const now = Date.now();
  const ago = (ms) => new Date(now - ms).toISOString();
  const DAY = 86400000;
  const HOUR = 3600000;

  const insUser = db.prepare(
    `INSERT INTO users (name, email, password_hash, role, department, prefs, created_at)
     VALUES (?, ?, ?, ?, ?, '{}', ?)`,
  );
  const insEvent = db.prepare(
    `INSERT INTO events (title, summary, description, category, department, venue_id, start_at, end_at, capacity,
       organiser_id, status, reject_reason, speaker, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insReg = db.prepare(
    `INSERT INTO registrations (event_id, user_id, status, ticket_code, created_at, checked_in_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insFeedback = db.prepare(
    'INSERT INTO feedback (event_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  const insNotif = db.prepare(
    'INSERT INTO notifications (user_id, title, body, link, read, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insAnn = db.prepare('INSERT INTO announcements (title, body, created_at) VALUES (?, ?, ?)');

  // Users
  const ids = {};
  for (const u of STAFF) {
    ids[u.key] = Number(
      insUser.run(u.name, u.email, hashPassword(PASSWORD), u.role, u.department, ago(60 * DAY)).lastInsertRowid,
    );
  }
  const students = STUDENT_NAMES.map((name, i) => {
    const parts = name.toLowerCase().split(' ');
    const email = `${parts[0]}.${parts[parts.length - 1]}@student.bukc.demo`;
    return Number(
      insUser.run(name, email, hashPassword(PASSWORD), 'student', STUDENT_DEPTS[i % STUDENT_DEPTS.length], ago((50 - i) * DAY))
        .lastInsertRowid,
    );
  });

  const usedCodes = new Set();
  const code = () => {
    let c;
    do c = randomTicketCode();
    while (usedCodes.has(c));
    usedCodes.add(c);
    return c;
  };
  const shuffled = () => {
    const a = [...students];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let registrations = 0;
  const eventIds = {};
  for (const e of EVENTS) {
    const startAt = pktAt(e.offset, ...e.start);
    const endAt = pktAt(e.offset, ...e.end);
    const createdAt = e.past ? ago((-e.offset + 14) * DAY) : ago((8 + Math.floor(rand() * 10)) * DAY);
    const id = Number(
      insEvent.run(
        e.title, e.summary, e.description, e.category, e.department, e.venue, startAt, endAt, e.capacity,
        ids[e.org], e.status || 'published', e.rejectReason || null, e.speaker, createdAt,
      ).lastInsertRowid,
    );
    eventIds[e.key] = id;

    // Registrations by other students, staggered so the waitlist order is stable.
    const pool = shuffled();
    const regCreated = (i) => new Date(Date.parse(createdAt) + (i + 1) * 3 * HOUR).toISOString();
    let i = 0;
    const attendees = [];
    for (; i < e.others; i++) {
      let status = 'confirmed';
      let checkedIn = null;
      if (e.past) {
        // A few no-shows keep "confirmed"; the rest attended.
        if (rand() < 0.85) {
          status = 'attended';
          checkedIn = new Date(Date.parse(startAt) + Math.floor(rand() * 25) * 60000).toISOString();
          attendees.push(pool[i]);
        }
      }
      insReg.run(id, pool[i], status, code(), regCreated(i), checkedIn);
      registrations++;
    }
    for (let w = 0; w < (e.waitlistOthers || 0); w++, i++) {
      insReg.run(id, pool[i], 'waitlisted', code(), regCreated(i), null);
      registrations++;
    }
    if (e.demo) {
      const checkedIn = e.demo === 'attended' ? new Date(Date.parse(startAt) + 7 * 60000).toISOString() : null;
      insReg.run(id, ids.student, e.demo, code(), regCreated(i + 1), checkedIn);
      registrations++;
    }

    // Ratings from other attendees (never from the demo student).
    for (let f = 0; f < Math.min(e.feedbackCount || 0, attendees.length); f++) {
      const r = rand();
      const rating = r < 0.5 ? 5 : r < 0.85 ? 4 : 3;
      const options = COMMENTS[rating];
      insFeedback.run(id, attendees[f], rating, options[Math.floor(rand() * options.length)], new Date(Date.parse(endAt) + (f + 1) * HOUR).toISOString());
    }
  }

  // Notifications
  const n = (user, title, body, link, read, when) => insNotif.run(user, title, body, link, read ? 1 : 0, when);
  n(ids.student, 'Registered: Intro to React Workshop', 'Your ticket is ready. Show the QR code at Computer Lab 3 (A-204).', `/events/${eventIds.react}`, true, ago(9 * DAY));
  n(ids.student, 'Registered: Cyber Security Awareness Seminar', 'Your ticket is ready. Show the QR code at the Main Auditorium entrance.', `/events/${eventIds.cyber}`, true, ago(6 * DAY));
  n(ids.student, 'How was Python for Data Analysis?', 'Rate the session in under a minute to help the organisers improve it.', `/events/${eventIds.python}`, false, ago(5 * DAY));
  n(ids.student, "You're on the waitlist: Career Fair Prep: CV Clinic", "You are number 2 on the waitlist. We'll let you know as soon as a seat opens.", `/events/${eventIds.cv}`, false, ago(1 * DAY));
  n(ids.cs, 'Event rejected: Late Night Gaming Tournament', 'Campus closes at 9 pm on weekdays. Please choose an earlier time or a weekend slot.', '/organiser', false, ago(2 * DAY));
  n(ids.cs, 'Approved: Figma for Beginners', 'Your event is now published and open for registration.', `/events/${eventIds.figma}`, true, ago(7 * DAY));
  n(ids.admin, 'New event awaiting review: Hackathon Kickoff: 24-Hour Build Challenge', 'Submitted by Computer Science Society.', '/admin', false, ago(20 * HOUR));

  // Announcements
  insAnn.run('Library open until 10 pm during exam weeks', 'The Central Library will stay open until 10 pm from Monday to Saturday for the next three weeks. Bring your student card for entry after 6 pm.', ago(5 * DAY));
  insAnn.run('Spring 2027 course registration opens soon', 'Course registration for Spring 2027 opens on the student portal next week. Clear any pending dues with the Accounts Office beforehand to avoid a hold.', ago(2 * DAY));
  insAnn.run('Step-free routes now on the campus map', 'The UniHub map now shows step-free routes using the East ramp. Note that Engineering Block C has no lift; contact Student Affairs if you need a ground-floor alternative.', ago(6 * HOUR));

  return { users: STAFF.length + students.length, events: EVENTS.length, registrations };
}
