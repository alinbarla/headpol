import type { ClusterDoc } from "@/lib/content/types";
import { bookingUrl } from "@/lib/products";

/**
 * Problem- and question-led guides. Each one owns a search intent the service
 * pages do not (yellow lenses, besiktning, replace vs polish) and hands the
 * reader on to booking.
 */
export const GUIDE_PAGES: ClusterDoc[] = [
  {
    slug: "gula-stralkastare",
    kind: "other",
    title: "Gula strålkastare? Orsak och åtgärd – polering 899 kr/par",
    description:
      "Därför blir strålkastare gula, matta och mjölkiga, vad det gör med ljuset och besiktningen, och hur gulnaden tas bort för gott. 899 kr/par på din adress.",
    h1: "Gula strålkastare",
    lead: "Gula, matta eller mjölkiga strålkastare är nästan alltid oxiderad plast på utsidan, inte smuts på insidan. Det går att slipa bort, polera klart och skydda — utan att byta hela enheten.",
    sections: [
      {
        heading: "Varför blir strålkastare gula?",
        paragraphs: [
          "Moderna strålkastarglas är gjorda av polykarbonat. Från fabrik har plasten ett tunt UV-skydd. Sol, vägsalt, grus och tvättborstar nöter bort skyddet med åren, och sedan börjar plasten oxidera.",
          "Oxidationen gör ytan gul, matt och lite sträv. Bilar som står ute gulnar snabbare än bilar i garage, och den sida som får mest sol blir ofta sämst först.",
        ],
      },
      {
        heading: "Gul, matt, mjölkig eller repig – vad betyder det?",
        paragraphs: [
          "Det mesta syns på utsidan och går att åtgärda. Det som sitter på insidan gör det inte.",
        ],
        bullets: [
          "Gul ton: oxidation i plasten. Försvinner när det skadade skiktet slipas bort",
          "Matt eller mjölkig yta: sönderfallet fabriksskydd och mikrosprickor. Går att slipa och polera klart",
          "Fina repor och lätta stenskott: oftast ytliga och går att slipa ner. Djupa stenskott kan synas svagt efteråt",
          "Imma eller vatten på insidan: läckande tätning eller ventil. Går inte att polera bort",
          "Spricka genom glaset: enheten behöver bytas",
        ],
      },
      {
        heading: "Därför ska du inte vänta",
        paragraphs: [
          "Oxiderad plast sprider ljuset. Du ser kortare och sämre i mörker och regn, och mötande trafik kan bländas av det spridda ljuset. Kraftigt gulnade eller matta glas kan också ge anmärkning vid besiktningen.",
          "Ju längre oxidationen får arbeta, desto djupare sitter den. Polerar du i tid går jobbet fortare och mer material blir kvar i glaset.",
        ],
        href: "/stralkastare-besiktning",
        linkLabel: "Strålkastare och besiktning",
      },
      {
        heading: "Så tar vi bort gulnaden",
        paragraphs: [
          "Vi maskerar lacken runt strålkastaren, våtslipar bort det oxiderade skiktet stegvis från P400 till P3000, polerar tillbaka klarheten och avslutar med UV-keramiskt skydd. Ett par tar normalt 45–60 minuter och görs på din adress.",
          "Priset är 899 kr/par inklusive moms, med 12 månaders garanti. Samma pris i hela vårt område i Stockholms län.",
        ],
        href: "/stralkastarpolering",
        linkLabel: "Så går poleringen till",
      },
      {
        heading: "Kommer gulnaden tillbaka?",
        paragraphs: [
          "Utan nytt UV-skydd, ja — ofta inom några månader. Därför ingår UV-keramiskt skydd alltid hos oss. Vill du ha det tåligaste skyddet, även mot stenskott, kan vi lägga PPF-folie direkt efter poleringen.",
        ],
        href: "/polering-ppf",
        linkLabel: "Polering + PPF samma besök",
      },
    ],
    faqs: [
      {
        question: "Kan man ta bort gula strålkastare med tandkräm?",
        answer:
          "Tandkräm kan ge lite klarare glas en kort tid, men oxidationen längre in sitter kvar och inget UV-skydd läggs på. Gulnaden kommer därför snabbt tillbaka.",
        href: "/stralkastarpolering",
        linkLabel: "Polera strålkastare själv eller låta proffs göra det",
      },
      {
        question: "Är det smuts eller fukt på insidan när strålkastaren är gul?",
        answer:
          "Nästan aldrig. Gulnaden sitter i plasten på utsidan. Känns ytan sträv och blir trasan gul när du gnuggar med lite polish är det oxidation. Imma eller droppar på insidan är fukt och behöver åtgärdas på verkstad.",
      },
      {
        question: "Måste man byta gula strålkastare?",
        answer:
          "Nej, så länge glaset är helt och inte har fukt på insidan. Polering kostar 899 kr/par, mot ofta 5 000–20 000 kr styck för nya enheter.",
        href: "/byta-stralkastare-pris",
        linkLabel: "Byta eller polera – prisjämförelse",
      },
    ],
    compareSlider: true,
    related: [
      { slug: "stralkastarpolering", label: "Polera strålkastare" },
      { slug: "stralkastare-besiktning", label: "Strålkastare och besiktning" },
      { slug: "byta-stralkastare-pris", label: "Byta eller polera" },
      { slug: "ppf", label: "PPF-folie" },
      { slug: "priser", label: "Priser" },
      { slug: "faq", label: "FAQ" },
    ],
  },
  {
    slug: "stralkastare-besiktning",
    kind: "other",
    title: "Strålkastare och besiktning: anmärkning för matta glas?",
    description:
      "Vad kontrolleras på strålkastarna vid besiktningen, när matta eller gula glas ger anmärkning och hur du fixar det före efterkontrollen. Polering 899 kr/par.",
    h1: "Strålkastare och besiktning",
    lead: "Vid besiktningen kontrolleras att strålkastarna fungerar, sitter rätt och ger en korrekt ljusbild. Gulnade, matta eller spruckna glas försämrar ljusbilden och är en vanlig orsak till anmärkning. Det mesta går att åtgärda på en timme.",
    sections: [
      {
        heading: "Vad kontrolleras på strålkastarna?",
        paragraphs: [
          "Besiktningsteknikern tittar på hela belysningen, inte bara på om lamporna lyser.",
        ],
        bullets: [
          "Att halvljus, helljus och övriga lampor fungerar",
          "Att strålkastarna är rätt inställda och ger en korrekt ljusbild",
          "Glasens skick: sprickor, kraftig oxidation och skador som påverkar ljuset",
          "Att strålkastarna sitter fast och har rätt typ av ljuskälla",
        ],
      },
      {
        heading: "Kan matta eller gula strålkastare ge anmärkning?",
        paragraphs: [
          "Ja, om glasen är så matta eller gula att ljusbilden påverkas. Oxiderad plast sprider ljuset, vilket ger kortare räckvidd och mer bländning för mötande trafik.",
          "Lätt gulnade glas brukar inte ge anmärkning, men de blir sämre för varje säsong. Det är billigare och enklare att polera i tid än att vänta tills glaset ger anmärkning.",
        ],
        href: "/gula-stralkastare",
        linkLabel: "Gula strålkastare: orsak och åtgärd",
      },
      {
        heading: "Fick du anmärkning? Så gör du",
        paragraphs: [
          "Blir bilen underkänd har du normalt en månad på dig att åtgärda felet och göra en efterkontroll. Gäller anmärkningen matta eller gula glas räcker polering i de flesta fall.",
          "Vi kommer till din adress i Stockholms län, polerar och lägger UV-keramiskt skydd för 899 kr/par. Det tar cirka en timme och det finns ofta lediga tider samma vecka.",
        ],
        href: "/#booking",
        linkLabel: "Boka tid",
      },
      {
        heading: "Ändras inställningen när strålkastarna poleras?",
        paragraphs: [
          "Nej. Vi arbetar bara på glasets utsida och rör inte infästning eller justering. Var strålkastarna felinställda redan före poleringen behöver de ställas in på en verkstad.",
          "Är lampan trasig, glaset sprucket eller enheten full av fukt hjälper inte polering. Då säger vi det innan vi börjar.",
        ],
      },
      {
        heading: "Inför besiktningen: snabb checklista",
        paragraphs: ["Gör en koll några dagar innan, gärna i mörker mot en vägg."],
        bullets: [
          "Testa halvljus, helljus, parkeringsljus, blinkers och bromsljus",
          "Titta efter gula, matta eller spruckna glas och imma på insidan",
          "Kontrollera att ljusbilden ser jämn ut på båda sidor",
          "Torka bort smuts och vägsalt från glasen",
        ],
      },
    ],
    faqs: [
      {
        question: "Blir bilen underkänd för gula strålkastare?",
        answer:
          "Det beror på hur mycket ljusbilden påverkas. Kraftigt gulnade eller matta glas kan ge anmärkning, lätt gulnade brukar inte göra det. Polering återställer klarheten i de flesta fall.",
      },
      {
        question: "Klarar bilen besiktningen efter polering?",
        answer:
          "I de flesta fall ja, när anmärkningen gällde matta eller gula glas. Polering tar bort oxidationen så att ljuset kommer ut som det ska. Felinställning, trasiga lampor och sprickor behöver åtgärdas separat.",
      },
      {
        question: "Hur snabbt kan ni komma före en efterkontroll?",
        answer:
          "Det finns ofta lediga tider samma vecka, vardagar efter 16 och helger 08–20. Välj tid i kalendern eller ring 076-344 11 68.",
        href: "/#booking",
        linkLabel: "Se lediga tider",
      },
    ],
    related: [
      { slug: "gula-stralkastare", label: "Gula strålkastare" },
      { slug: "stralkastarpolering", label: "Polera strålkastare" },
      { slug: "stralkastarrenovering", label: "Strålkastarrenovering" },
      { slug: "byta-stralkastare-pris", label: "Byta eller polera" },
      { slug: "priser", label: "Priser" },
      { slug: "faq", label: "FAQ" },
    ],
  },
  {
    slug: "byta-stralkastare-pris",
    kind: "other",
    title: "Byta strålkastare – pris jämfört med att polera dem",
    description:
      "Vad kostar det att byta strålkastare? Ofta 5 000–20 000 kr styck med montering. Se när det räcker att polera för 899 kr/par och när ett byte behövs.",
    h1: "Byta strålkastare eller polera?",
    lead: "En ny strålkastare kostar ofta 5 000–20 000 kr styck med montering. Är glaset bara gult, matt eller repigt räcker det nästan alltid att polera båda sidorna för 899 kr/par.",
    sections: [
      {
        heading: "Vad kostar det att byta strålkastare?",
        paragraphs: [
          "Priset beror på bilmodell och teknik. Halogenstrålkastare är billigast, xenon och LED dyrare, och adaptiva matrisstrålkastare kan kosta betydligt mer än 20 000 kr styck.",
          "Till delen kommer montering. På många bilar måste stötfångaren av för att komma åt, vilket tar verkstadstid, och efter bytet ska strålkastaren ställas in.",
        ],
        bullets: [
          "Originalenhet: ofta 5 000–20 000 kr styck plus montering",
          "Eftermarknadsenhet: billigare, men passform och ljusbild varierar",
          "Begagnad enhet: billig, men ofta lika gammal och snart lika gul",
          "Polering av båda sidorna hos oss: 899 kr/par på din adress",
        ],
      },
      {
        heading: "När räcker det att polera?",
        paragraphs: [
          "När problemet sitter på glasets utsida: gul ton, matt eller mjölkig yta, fina repor och lätta stenskott. Vi slipar bort det skadade skiktet, polerar och lägger UV-keramiskt skydd. Du får 12 månaders garanti.",
        ],
        href: "/gula-stralkastare",
        linkLabel: "Gula strålkastare: orsak och åtgärd",
      },
      {
        heading: "När måste strålkastaren bytas?",
        paragraphs: ["Polering hjälper inte när felet sitter i själva enheten."],
        bullets: [
          "Spricka genom glaset",
          "Imma eller vatten på insidan som inte försvinner",
          "Trasiga fästen eller en enhet som sitter löst",
          "Bränd eller missfärgad reflektor på insidan",
        ],
      },
      {
        heading: "Räkneexempel",
        paragraphs: [
          "Två gulnade originalstrålkastare kan lätt kosta över 10 000 kr att byta, och mer med LED. Att polera båda kostar 899 kr och tar cirka en timme hemma hos dig.",
          "Byter du bara den ena sidan syns skillnaden mot den gamla direkt. Polerar du båda blir de lika.",
        ],
      },
      {
        heading: "Täcker försäkringen nya strålkastare?",
        paragraphs: [
          "Gulnade och matta glas räknas som slitage och täcks normalt inte. Stenskott eller trafikskada kan däremot gå på vagnskadeförsäkringen, beroende på villkor och självrisk. Fråga ditt försäkringsbolag.",
        ],
      },
    ],
    faqs: [
      {
        question: "Vad kostar en ny strålkastare?",
        answer:
          "Ofta 5 000–20 000 kr styck för en originalenhet, plus montering och inställning. LED- och matrisstrålkastare kan kosta mer.",
      },
      {
        question: "Kan man byta bara glaset på strålkastaren?",
        answer:
          "På vissa modeller finns separata glas, men de sitter limmade och enheten måste öppnas och tätas om. Det är ofta dyrare och mer riskabelt än att polera.",
      },
      {
        question: "Är det billigare att polera än att byta?",
        answer:
          "Ja, så länge glaset är helt. Polering med UV-skydd kostar 899 kr/par hos oss, med 12 månaders garanti.",
        href: "/priser",
        linkLabel: "Se alla priser",
      },
    ],
    compareSlider: true,
    related: [
      { slug: "gula-stralkastare", label: "Gula strålkastare" },
      { slug: "stralkastarpolering", label: "Polera strålkastare" },
      { slug: "priser", label: "Priser" },
      { slug: "stralkastare-besiktning", label: "Strålkastare och besiktning" },
      { slug: "ppf", label: "PPF-folie" },
      { slug: "faq", label: "FAQ" },
    ],
  },
  {
    // Owns the kit intent ("strålkastarpolering kit", "polera strålkastare
    // kit", "strålkastarrenoveringskit"). The hub /stralkastarpolering keeps
    // general DIY vs hiring and hands kit questions here.
    slug: "polera-stralkastare-kit",
    kind: "other",
    title: "Strålkastarpolering kit – fungerar det? Kit eller proffs",
    description:
      "Strålkastarpolering kit från Jula eller Biltema: vad ett bra kit ska innehålla, vanliga misstag och när 899 kr/par med UV-skydd och 12 mån garanti lönar sig.",
    h1: "Strålkastarpolering kit – fungerar det?",
    lead: "Ett strålkastarpolering kit fungerar på lätt matta glas om det har flera slipsteg och ett riktigt UV-skydd, och om du följer varje steg. På djupt gula glas, eller glas som gulnat igen efter en tidigare polering, räcker kitet sällan. Här är vad ett bra kit ska innehålla, var det brukar gå fel och vad det kostar jämfört med att låta oss göra jobbet för 899 kr/par.",
    offerStrip: {
      priceLine: "Hellre färdigt? 899 kr/par på din adress",
      proofLine: "Slipning P400–P3000 · UV-keramiskt skydd · 12 mån garanti",
      bullets: [
        "Båda strålkastarna ingår",
        "Betala efter jobbet",
        "Går glaset inte att rädda tar vi inte betalt",
      ],
      primaryCta: "Boka tid",
      primaryHref: bookingUrl("polering"),
      secondaryCta: "Se priser",
      secondaryHref: "/priser",
      tertiaryCta: "Ring 076-344 11 68",
      tertiaryHref: "tel:+46763441168",
    },
    sections: [
      {
        heading: "Vad som avgör om kitet fungerar",
        paragraphs: [
          "Gulnaden sitter i plasten, inte på den. Strålkastarglas är polykarbonat med ett tunt UV-skydd från fabrik. När skyddet är borta oxiderar plasten en bit in. Ett kit fungerar när det slipar bort hela det oxiderade skiktet och sedan lägger ett nytt skydd. Ett kit som bara putsar ytan ger klarare glas i några veckor.",
          "Två saker avgör därför resultatet: hur grovt kitet börjar slipa och vilket skydd det avslutas med. Märket på kartongen spelar mindre roll.",
        ],
      },
      {
        heading: "Räcker ett kit för dina strålkastare?",
        paragraphs: [
          "Titta på glaset i dagsljus och känn med fingret innan du köper något.",
        ],
        bullets: [
          "Lätt matt eller svagt gul yta, slät att ta på: ett kit med flera slipkorn och UV-försegling kan räcka",
          "Tydligt gul, sträv yta, eller glas som gulnat igen efter en tidigare polering: oxidationen sitter djupt och kräver grövre slipning än de flesta kit har",
          "Imma eller vatten på insidan, eller en spricka genom glaset: inget kit hjälper, och inte polering heller",
        ],
        href: "/gula-stralkastare",
        linkLabel: "Gula strålkastare: orsak och åtgärd",
      },
      {
        heading: "Fyra typer av kit – och vad de klarar",
        paragraphs: [
          "I svenska butiker kostar de från ett par hundralappar upp till omkring 800 kr för kit med klarlack (december 2026). Skillnaden ligger i vad som ingår.",
        ],
        bullets: [
          "Polish utan slippapper: tar bort en tunn hinna och ger glans en kort tid. Inget nytt UV-skydd, så gulnaden kommer tillbaka på några veckor",
          "Handkit med slippapper och UV-försegling: det vanligaste. Fungerar på lätt matta glas om förseglingen är gjord för polykarbonat och läggs på rätt",
          "Kit för borrmaskin: sliprondeller som går fortare, men som värmer plasten och kan slipa ojämnt eller ta i lister och lack om du inte maskerar noga",
          "Kit med klarlack: slipning och en klarlack som sprayas på. Ofta mer hållbart än en försegling som stryks på, men svårare att få jämnt och kräver dammfri miljö, rätt temperatur och tid att härda",
        ],
      },
      {
        heading: "Det här ska ett bra kit innehålla",
        paragraphs: [
          "Läs vad som ingår innan du köper. Vissa kit har bara ett enda slippapper, till exempel P2000. Det kan räcka på lätt matta glas, men inte på glas som är tydligt gula.",
        ],
        bullets: [
          "Flera slipkorn, och ett grovt startkorn om glaset är gult. Själva börjar vi på P400 på kraftigt oxiderade glas och går stegvis upp till P3000",
          "Plastpolish som tar bort slipspåren",
          "UV-försegling eller klarlack gjord för polykarbonat, inte vanligt bilvax",
          "Maskeringstejp, handskar och rengöring som avfettar glaset före förseglingen",
        ],
      },
      {
        heading: "Polera strålkastare med kit: så får du resultatet att hålla",
        paragraphs: [
          "Ordningen är viktigare än produkten. De här momenten är där kit oftast går fel.",
        ],
        bullets: [
          "Börja med en strålkastare och titta på resultatet i dagsljus innan du gör den andra",
          "Slipa vått tills hela ytan är jämnt matt i varje korn. Glansiga fläckar betyder att oxidationen sitter kvar",
          "Gå inte vidare till nästa korn förrän spåren från det förra är borta",
          "Lägg förseglingen på ren, torr och sval plast, aldrig i direkt sol",
          "Låt skyddet härda så länge kitets anvisning säger och vänta med biltvätten",
        ],
        href: "/stralkastarpolering",
        linkLabel: "Polera strålkastare: hela guiden steg för steg",
      },
      {
        heading: "Vanliga misstag med strålkastarkit",
        paragraphs: [
          "Några fel syns direkt, andra först efter några veckor eller efter första tvätten.",
        ],
        bullets: [
          "För fint startkorn: ytan blir klarare men den gula tonen sitter kvar",
          "Slipspår som syns i ljuset: ett korn hoppades över eller fick för kort tid",
          "Ränder eller fläckar i förseglingen: den lades på varm plast eller i blåst",
          "Repor i lack och lister runt glaset: för dålig maskering, särskilt med borrmaskin",
          "Inget eller fel skydd på slutet: glaset gulnar igen, eftersom fabriksskyddet nu är bortslipat",
        ],
      },
      {
        heading: "När ett kit inte räcker",
        paragraphs: [
          "Inget kit hjälper mot imma eller vatten på insidan, eller mot en spricka genom glaset. Då behöver enheten åtgärdas på verkstad eller bytas.",
          "Kitet är också ett osäkert val när glaset är djupt gult, har gulnat igen efter en tidigare polering eller har många repor. Då krävs grövre slipning och fler steg än de flesta kit har.",
        ],
        href: "/byta-stralkastare-pris",
        linkLabel: "Byta eller polera – när byte behövs",
      },
      {
        heading: "Kit eller proffs: vad det kostar på riktigt",
        paragraphs: [
          "Kitets pris är bara en del av kostnaden. Räkna också med tiden, extra slippapper om kitet inte räcker och ett nytt försök om resultatet inte håller.",
        ],
        bullets: [
          "Kit: från ett par hundralappar upp till omkring 800 kr, och 1–2 timmar för ett par. Du står själv för resultatet, och hållbarheten beror på skyddet du lägger på",
          "Hos oss: 899 kr/par inklusive moms på din adress, cirka 1 timme, slipning P400–P3000, UV-keramiskt skydd och 12 månaders garanti",
          "Du betalar efter jobbet, och går glaset inte att rädda tar vi inte betalt",
        ],
        href: "/priser",
        linkLabel: "Alla priser och vad som ingår",
      },
      {
        heading: "Har du redan provat ett kit?",
        paragraphs: [
          "Då går det oftast bra att polera om. Slipningen från P400 tar bort både oxidationen och resterna av den gamla förseglingen, och sedan lägger vi UV-keramiskt skydd. Priset är detsamma: 899 kr/par.",
        ],
        href: bookingUrl("polering"),
        linkLabel: "Boka polering 899 kr/par",
      },
    ],
    faqs: [
      {
        question: "Vilket strålkastarpolering kit är bäst?",
        answer:
          "Det kit som har flera slipkorn och avslutas med en UV-försegling eller klarlack gjord för polykarbonat. Ett kit som bara innehåller polish ger klarare glas en kort tid men inget nytt skydd. Stegen betyder mer än märket.",
      },
      {
        question: "Strålkastarpolering kit från Jula eller Biltema – vilket ska jag välja?",
        answer:
          "Jämför innehållet, inte butiken: hur många slipkorn som ingår, om det finns en UV-försegling eller klarlack och om kitet är för hand eller borrmaskin. Är glaset tydligt gult, välj ett kit med grovt startkorn eller låt oss göra jobbet.",
      },
      {
        question: "Hur länge håller resultatet från ett kit?",
        answer:
          "Det beror nästan helt på skyddet. Utan UV-försegling brukar gulnaden komma tillbaka inom några veckor till några månader. Med ett riktigt skydd håller det längre. På vår polering lämnar vi 12 månaders garanti.",
      },
      {
        question: "Behöver jag borrmaskin för ett strålkastarkit?",
        answer:
          "Nej, de flesta kit görs för hand. Kit för borrmaskin går fortare men värmer plasten och kräver noggrann maskering. För hand tar det längre tid men är lättare att styra.",
      },
      {
        question: "Räcker ett kit inför besiktningen?",
        answer:
          "På lätt matta glas kan det räcka. Har glasen redan gett anmärkning sitter oxidationen ofta djupt, och ett kit med fint startkorn tar inte alltid bort allt. Gäller anmärkningen matta eller gula glas räcker polering i de flesta fall, men vi kan inte lova utfallet av hela besiktningen.",
        href: "/stralkastare-besiktning",
        linkLabel: "Strålkastare och besiktning",
      },
    ],
    images: [
      {
        src: "/images/step-map/sanding.webp",
        alt: "Våtslipning av gulnad strålkastare med grovt startkorn",
        caption: "Ett grovt startkorn tar hela det oxiderade skiktet, inte bara ytan.",
      },
      {
        src: "/images/step-map/ceramic.webp",
        alt: "UV-keramiskt skydd läggs på nypolerad strålkastare",
        caption: "Skyddet på slutet är det som avgör hur länge resultatet håller.",
      },
    ],
    compareSlider: true,
    related: [
      { slug: "stralkastarpolering", label: "Polera strålkastare" },
      { slug: "gula-stralkastare", label: "Gula strålkastare" },
      { slug: "stralkastare-besiktning", label: "Strålkastare och besiktning" },
      { slug: "byta-stralkastare-pris", label: "Byta eller polera" },
      { slug: "priser", label: "Priser" },
      { slug: "faq", label: "FAQ" },
    ],
    publishedAt: "2026-12-02",
    updatedAt: "2026-12-02",
  },
];
