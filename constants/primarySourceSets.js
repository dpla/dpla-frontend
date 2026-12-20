export const TITLE = "Primary Source Sets";
export const DESCRIPTION = `Primary source collections exploring topics in
history, literature, and culture developed by educators — complete with
teaching guides for class use.`;

// The PSS media bucket. next.config.js's CLOUDFRONT_MEDIA (CSP) must match.
export const PSS_MEDIA_BASE = "https://d2jf00asb0fe6y.cloudfront.net/";
// The same bucket served from dp.la itself. A download link points here: a
// browser saves a file only when the link is on the page's own site.
export const PSS_MEDIA_DOWNLOAD_BASE = "https://dp.la/pss-media/";

export const subjectOptions = [
  { value: "all-subjects", label: "All Subjects" },
  { value: "us-history", label: "US History" },
  { value: "american-literature", label: "American Literature" },
  { value: "science-and-technology", label: "Science and Technology" },
  { value: "world-history", label: "World History" },
  { value: "arts", label: "Arts" },
  { value: "african-american-experience", label: "African Americans" },
  { value: "asian-americans", label: "Asian Americans" },
  { value: "labor-history", label: "Labor History" },
  { value: "latino-americans", label: "Latino Americans" },
  { value: "law-government", label: "Law and Government" },
  { value: "migration", label: "Migration" },
  { value: "native-americans", label: "Native Americans" },
  { value: "cultural-movements", label: "Social Movements" },
  { value: "women", label: "Women" }
];

export const timePeriodOptions = [
  { value: "all-time-periods", label: "All Time Periods" },
  {
    value: "three-worlds-meet-beginnings-to-1620",
    label: "Three Worlds Meet (Beginnings to 1620)"
  },
  {
    value: "colonization-and-settlement-1585-1763",
    label: "Colonization and Settlement (1585-1763)"
  },
  {
    value: "revolution-and-the-new-nation-1754-1820s",
    label: "Revolution and the New Nation (1754-1820s)"
  },
  {
    value: "expansion-and-reform-1801-1861",
    label: "Expansion and Reform (1801-1861)"
  },
  {
    value: "civil-war-and-reconstruction-1850-1877",
    label: "Civil War and Reconstruction (1850-1877)"
  },
  {
    value: "the-development-of-the-industrial-united-states-1870-1900",
    label: "The Development of the Industrial United States (1870-1900)"
  },
  {
    value: "the-emergence-of-modern-america-1890-1930",
    label: "The Emergence of Modern America (1890-1930)"
  },
  {
    value: "the-great-depression-and-world-war-ii-1929-1945",
    label: "The Great Depression and World War II (1929-1945)"
  },
  {
    value: "postwar-united-states-1945-to-early-1970s",
    label: "Postwar United States (1945 to early 1970s)"
  },
  {
    value: "contemporary-united-states-1968-to-the-present",
    label: "Contemporary United States (1968 to the present)"
  }
];

