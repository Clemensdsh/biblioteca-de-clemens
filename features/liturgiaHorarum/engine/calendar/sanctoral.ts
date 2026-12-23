// Synced from lh-engine/src/calendar/sanctoral.ts via tools/bundle/sync-to-site.ts.
// General Roman Calendar fixed-date celebrations (MM-DD -> entries in priority/listing order).
export type CelebrationRank =
  | 'solemnity'
  | 'sunday'
  | 'feast'
  | 'memorial'
  | 'optional_memorial'
  | 'weekday'
  | 'commemoration_of_all_souls'

export interface FixedSanctoralEntry {
  title: string
  rank: CelebrationRank
  lordFeast?: boolean
}

export const FIXED_SANCTORAL: Record<string, readonly FixedSanctoralEntry[]> = {
  "01-01": [
    {
      "title": "SANCTÆ DEI GENETRICIS MARIÆ",
      "rank": "solemnity"
    }
  ],
  "01-02": [
    {
      "title": "Ss. Basilii Magni et Gregorii Nazianzeni, episcoporum et Ecclesiæ doctorum",
      "rank": "memorial"
    }
  ],
  "01-03": [
    {
      "title": "Sanctissimi Nominis Iesu",
      "rank": "optional_memorial"
    }
  ],
  "01-06": [
    {
      "title": "IN EPIPHANIA DOMINI",
      "rank": "solemnity"
    }
  ],
  "01-07": [
    {
      "title": "S. Raimundi de Penyafort, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "01-13": [
    {
      "title": "S. Hilarii, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "01-17": [
    {
      "title": "S. Antonii, abbatis",
      "rank": "memorial"
    }
  ],
  "01-20": [
    {
      "title": "S. Fabiani, papæ et martyris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Sebastiani, martyris",
      "rank": "optional_memorial"
    }
  ],
  "01-21": [
    {
      "title": "S. Agnetis, virginis et martyris",
      "rank": "memorial"
    }
  ],
  "01-22": [
    {
      "title": "S. Vincentii, diaconi et martyris",
      "rank": "optional_memorial"
    }
  ],
  "01-24": [
    {
      "title": "S. Francisci de Sales, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "01-25": [
    {
      "title": "In Conversione S. Pauli, apostoli",
      "rank": "feast"
    }
  ],
  "01-26": [
    {
      "title": "Ss. Timothei et Titi, episcoporum",
      "rank": "memorial"
    }
  ],
  "01-27": [
    {
      "title": "S. Angelæ Merici, virginis",
      "rank": "optional_memorial"
    }
  ],
  "01-28": [
    {
      "title": "S. Thomæ de Aquino, presbyteri et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "01-31": [
    {
      "title": "S. Ioannis Bosco, presbyteri",
      "rank": "memorial"
    }
  ],
  "02-02": [
    {
      "title": "In Præsentatione Domini",
      "rank": "feast",
      "lordFeast": true
    }
  ],
  "02-03": [
    {
      "title": "S. Blasii, episcopi et martyris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Ansgarii, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "02-05": [
    {
      "title": "S. Agathæ, virginis et martyris",
      "rank": "memorial"
    }
  ],
  "02-06": [
    {
      "title": "Ss. Pauli Miki et sociorum, martyrum",
      "rank": "memorial"
    }
  ],
  "02-08": [
    {
      "title": "S. Hieronymi Emiliani",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Iosephinæ Bakhita, virginis",
      "rank": "optional_memorial"
    }
  ],
  "02-10": [
    {
      "title": "S. Scholasticæ, virginis",
      "rank": "memorial"
    }
  ],
  "02-11": [
    {
      "title": "Beatæ Mariæ Virginis de Lourdes",
      "rank": "optional_memorial"
    }
  ],
  "02-14": [
    {
      "title": "Ss. Cyrilli, monachi, et Methodii, episcopi",
      "rank": "memorial"
    }
  ],
  "02-17": [
    {
      "title": "Ss. Septem Fundatorum Ordinis Servorum B. M. V.",
      "rank": "optional_memorial"
    }
  ],
  "02-21": [
    {
      "title": "S. Petri Damiani, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "02-22": [
    {
      "title": "Cathedræ S. Petri Apostoli",
      "rank": "feast"
    }
  ],
  "02-23": [
    {
      "title": "S. Polycarpi, episcopi et martyris",
      "rank": "memorial"
    }
  ],
  "02-27": [
    {
      "title": "S. Gregorii Narecensis, abbatis et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "03-04": [
    {
      "title": "S. Casimiri",
      "rank": "optional_memorial"
    }
  ],
  "03-07": [
    {
      "title": "Ss. Perpetuæ et Felicitatis, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "03-08": [
    {
      "title": "S. Ioannis a Deo, religiosi",
      "rank": "optional_memorial"
    }
  ],
  "03-09": [
    {
      "title": "S. Franciscæ Romanæ, religiosæ",
      "rank": "optional_memorial"
    }
  ],
  "03-17": [
    {
      "title": "S. Patricii, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "03-18": [
    {
      "title": "S. Cyrilli Hierosolymitani, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "03-19": [
    {
      "title": "S. IOSEPH, SPONSI BEATÆ MARIÆ VIRGINIS",
      "rank": "solemnity"
    }
  ],
  "03-23": [
    {
      "title": "S. Turibii de Mogrovejo, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "03-25": [
    {
      "title": "IN ANNUNTIATIONE DOMINI",
      "rank": "solemnity"
    }
  ],
  "04-02": [
    {
      "title": "S. Francisci de Paola, eremitæ",
      "rank": "optional_memorial"
    }
  ],
  "04-04": [
    {
      "title": "S. Isidori, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "04-05": [
    {
      "title": "S. Vincentii Ferrer, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "04-07": [
    {
      "title": "S. Ioannis Baptistæ de la Salle, presbyteri",
      "rank": "memorial"
    }
  ],
  "04-11": [
    {
      "title": "S. Stanislai, episcopi et martyris",
      "rank": "memorial"
    }
  ],
  "04-13": [
    {
      "title": "S. Martini I, papæ et martyris",
      "rank": "optional_memorial"
    }
  ],
  "04-21": [
    {
      "title": "S. Anselmi, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "04-23": [
    {
      "title": "S. Georgii, martyris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Adalberti, episcopi et martyris",
      "rank": "optional_memorial"
    }
  ],
  "04-24": [
    {
      "title": "S. Fidelis a Sigmaringen, presbyteri et martyris",
      "rank": "optional_memorial"
    }
  ],
  "04-25": [
    {
      "title": "S. Marci, evangelistæ",
      "rank": "feast"
    }
  ],
  "04-28": [
    {
      "title": "S. Petri Chanel, presbyteri et martyris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Ludovici M. Grignion de Montfort, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "04-29": [
    {
      "title": "S. Catharinæ Senensis, virginis et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "04-30": [
    {
      "title": "S. Pii V, papæ",
      "rank": "optional_memorial"
    }
  ],
  "05-01": [
    {
      "title": "S. Ioseph Opificis",
      "rank": "optional_memorial"
    }
  ],
  "05-02": [
    {
      "title": "S. Athanasii, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "05-03": [
    {
      "title": "Ss. Philippi et Iacobi, apostolorum",
      "rank": "feast"
    }
  ],
  "05-10": [
    {
      "title": "S. Ioannis De Avila, presbyteri et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "05-12": [
    {
      "title": "Ss. Nerei et Achillei, martyrum",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Pancratii, martyris",
      "rank": "optional_memorial"
    }
  ],
  "05-13": [
    {
      "title": "Beatæ Mariæ Virginis de Fatima",
      "rank": "optional_memorial"
    }
  ],
  "05-14": [
    {
      "title": "S. Matthiæ, apostoli",
      "rank": "feast"
    }
  ],
  "05-18": [
    {
      "title": "S. Ioannis I, papæ et martyris",
      "rank": "optional_memorial"
    }
  ],
  "05-20": [
    {
      "title": "S. Bernardini Senensis, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "05-21": [
    {
      "title": "Ss. Christophori Magallanes, presbyteri, et sociorum, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "05-22": [
    {
      "title": "S. Ritæ de Cascia, religiosæ",
      "rank": "optional_memorial"
    }
  ],
  "05-25": [
    {
      "title": "S. Bedæ Venerabilis, presbyteri et Ecclesiæ doct.",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Gregorii VII, papæ",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Mariæ Magdalenæ de’ Pazzi, virginis",
      "rank": "optional_memorial"
    }
  ],
  "05-26": [
    {
      "title": "S. Philippi Neri, presbyteri",
      "rank": "memorial"
    }
  ],
  "05-27": [
    {
      "title": "S. Augustini Cantuariensis, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "05-29": [
    {
      "title": "S. Pauli VI, papæ",
      "rank": "optional_memorial"
    }
  ],
  "05-31": [
    {
      "title": "In visitatione Beatæ Mariæ Virginis",
      "rank": "feast"
    }
  ],
  "06-01": [
    {
      "title": "S. Iustini, martyris",
      "rank": "memorial"
    }
  ],
  "06-02": [
    {
      "title": "Ss. Marcellini et Petri, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "06-03": [
    {
      "title": "Ss. Caroli Lwanga et sociorum, martyrum",
      "rank": "memorial"
    }
  ],
  "06-05": [
    {
      "title": "S. Bonifatii, episcopi et martyris",
      "rank": "memorial"
    }
  ],
  "06-06": [
    {
      "title": "S. Norberti, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "06-09": [
    {
      "title": "S. Ephræm, diaconi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "06-11": [
    {
      "title": "S. Barnabæ, apostoli",
      "rank": "memorial"
    }
  ],
  "06-13": [
    {
      "title": "S. Antonii de Padova, presbyteri et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "06-19": [
    {
      "title": "S. Romualdi, abbatis",
      "rank": "optional_memorial"
    }
  ],
  "06-21": [
    {
      "title": "S. Aloisii Gonzaga, religiosi",
      "rank": "memorial"
    }
  ],
  "06-22": [
    {
      "title": "S. Paulini Nolani, episcopi",
      "rank": "optional_memorial"
    },
    {
      "title": "Ss. Ioannis Fisher, episcopi, et Thomæ More, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "06-24": [
    {
      "title": "IN NATIVITATE S. IOANNIS BAPTISTÆ",
      "rank": "solemnity"
    }
  ],
  "06-27": [
    {
      "title": "S. Cyrilli Alexandrini, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "06-28": [
    {
      "title": "S. Irenæi, episcopi et martyris, Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "06-29": [
    {
      "title": "SS. PETRI ET PAULI, APOSTOLORUM",
      "rank": "solemnity"
    }
  ],
  "06-30": [
    {
      "title": "Ss. Protomartyrum Sanctæ Romanæ Ecclesiæ",
      "rank": "optional_memorial"
    }
  ],
  "07-03": [
    {
      "title": "S. Thomæ, apostoli",
      "rank": "feast"
    }
  ],
  "07-04": [
    {
      "title": "S. Elisabeth Lusitaniæ",
      "rank": "optional_memorial"
    }
  ],
  "07-05": [
    {
      "title": "S. Antonii Mariæ Zaccaria, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "07-06": [
    {
      "title": "S. Mariæ Goretti, virginis et martyris",
      "rank": "optional_memorial"
    }
  ],
  "07-09": [
    {
      "title": "Ss. Augustini Zhao Rong, presbyteri, et sociorum, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "07-11": [
    {
      "title": "S. Benedicti, abbatis",
      "rank": "memorial"
    }
  ],
  "07-13": [
    {
      "title": "S. Henrici",
      "rank": "optional_memorial"
    }
  ],
  "07-14": [
    {
      "title": "S. Camilli de Lellis, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "07-15": [
    {
      "title": "S. Bonaventuræ, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "07-16": [
    {
      "title": "Beatæ Mariæ Virginis de Monte Carmelo",
      "rank": "optional_memorial"
    }
  ],
  "07-20": [
    {
      "title": "S. Apollinaris, episcopi et martyris",
      "rank": "optional_memorial"
    }
  ],
  "07-21": [
    {
      "title": "S. Laurentii de Brindisi, presbyteri et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "07-22": [
    {
      "title": "S. Mariæ Magdalenæ",
      "rank": "feast"
    }
  ],
  "07-23": [
    {
      "title": "S. Brigittæ, religiosæ",
      "rank": "optional_memorial"
    }
  ],
  "07-24": [
    {
      "title": "S. Sarbelii Makhlūf, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "07-25": [
    {
      "title": "S. Iacobi, apostoli",
      "rank": "feast"
    }
  ],
  "07-26": [
    {
      "title": "Ss. Ioachim et Annæ, parentum Beatæ Mariæ Virginis",
      "rank": "memorial"
    }
  ],
  "07-29": [
    {
      "title": "Ss. Marthæ, Mariæ et Lazari",
      "rank": "memorial"
    }
  ],
  "07-30": [
    {
      "title": "S. Petri Chrysologi, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "07-31": [
    {
      "title": "S. Ignatii de Loyola, presbyteri",
      "rank": "memorial"
    }
  ],
  "08-01": [
    {
      "title": "S. Alfonsi Mariæ de’ Liguori, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "08-02": [
    {
      "title": "S. Eusebii Vercellensis, episcopi",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Petri Iuliani Eymard, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "08-04": [
    {
      "title": "S. Ioannis Mariæ Vianney, presbyteri",
      "rank": "memorial"
    }
  ],
  "08-05": [
    {
      "title": "In dedicatione Basilicæ s. Mariæ",
      "rank": "optional_memorial"
    }
  ],
  "08-06": [
    {
      "title": "In Transfiguratione Domini",
      "rank": "feast",
      "lordFeast": true
    }
  ],
  "08-07": [
    {
      "title": "Ss. Xysti II, Papæ, et sociorum, martyrum",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Caietani, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "08-08": [
    {
      "title": "S. Dominici, presbyteri",
      "rank": "memorial"
    }
  ],
  "08-09": [
    {
      "title": "S. Teresiæ Benedictæ a Cruce, virginis et martyris",
      "rank": "optional_memorial"
    }
  ],
  "08-10": [
    {
      "title": "S. Laurentii, diaconi et martyris",
      "rank": "feast"
    }
  ],
  "08-11": [
    {
      "title": "S. Claræ, virginis",
      "rank": "memorial"
    }
  ],
  "08-12": [
    {
      "title": "S. Ioannæ Franciscæ de Chantal, religiosæ",
      "rank": "optional_memorial"
    }
  ],
  "08-13": [
    {
      "title": "Ss. Pontiani, papæ, et Hippolyti, presbyteri, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "08-14": [
    {
      "title": "S. Maximiliani Mariæ Kolbe, presbyteri et martyris",
      "rank": "memorial"
    }
  ],
  "08-15": [
    {
      "title": "IN ASSUMPTIONE BEATÆ MARIÆ VIRGINIS",
      "rank": "solemnity"
    }
  ],
  "08-16": [
    {
      "title": "S. Stephani Hungariæ",
      "rank": "optional_memorial"
    }
  ],
  "08-19": [
    {
      "title": "S. Ioannis Eudes, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "08-20": [
    {
      "title": "S. Bernardi, abbatis et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "08-21": [
    {
      "title": "S. Pii X, papæ",
      "rank": "memorial"
    }
  ],
  "08-22": [
    {
      "title": "Beatæ Mariæ Virginis Reginæ",
      "rank": "memorial"
    }
  ],
  "08-23": [
    {
      "title": "S. Rosæ de Lima, virginis",
      "rank": "optional_memorial"
    }
  ],
  "08-24": [
    {
      "title": "S. Bartholomæi, apostoli",
      "rank": "feast"
    }
  ],
  "08-25": [
    {
      "title": "S. Ioseph de Calasanz, presbyteri",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Ludovici",
      "rank": "optional_memorial"
    }
  ],
  "08-27": [
    {
      "title": "S. Monicæ",
      "rank": "memorial"
    }
  ],
  "08-28": [
    {
      "title": "S. Augustini, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "08-29": [
    {
      "title": "In Passione s. Ioannis Baptistæ",
      "rank": "memorial"
    }
  ],
  "09-03": [
    {
      "title": "S. Gregorii Magni, papæ et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "09-05": [
    {
      "title": "S. Teresiæ de Calcutta, virginis",
      "rank": "optional_memorial"
    }
  ],
  "09-08": [
    {
      "title": "In Nativitate Beatæ Mariæ Virginis",
      "rank": "feast"
    }
  ],
  "09-09": [
    {
      "title": "S. Petri Claver, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "09-12": [
    {
      "title": "Ss. Nominis B. Mariæ Virginis",
      "rank": "optional_memorial"
    }
  ],
  "09-13": [
    {
      "title": "S. Ioannis Chrysostomi, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "09-14": [
    {
      "title": "In Exaltatione Sanctæ Crucis",
      "rank": "feast",
      "lordFeast": true
    }
  ],
  "09-15": [
    {
      "title": "Beatæ Mariæ Virginis Perdolentis",
      "rank": "memorial"
    }
  ],
  "09-16": [
    {
      "title": "Ss. Cornelii, papæ, et Cypriani, episcopi, martyrum",
      "rank": "memorial"
    }
  ],
  "09-17": [
    {
      "title": "S. Roberti Bellarmino, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Hildegardis Bingensis, virginis et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "09-19": [
    {
      "title": "S. Ianuarii, episcopi et martyris",
      "rank": "optional_memorial"
    }
  ],
  "09-20": [
    {
      "title": "Ss. Andreæ Kim Taegǒn, presbyteri, et Pauli Chǒng Hasang, et sociorum, martyrum",
      "rank": "memorial"
    }
  ],
  "09-21": [
    {
      "title": "S. Matthæi, apostoli et evangelistæ",
      "rank": "feast"
    }
  ],
  "09-23": [
    {
      "title": "S. Pii de Pietrelcina, presbyteri",
      "rank": "memorial"
    }
  ],
  "09-26": [
    {
      "title": "Ss. Cosmæ et Damiani, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "09-27": [
    {
      "title": "S. Vincentii de Paul, presbyteri",
      "rank": "memorial"
    }
  ],
  "09-28": [
    {
      "title": "S. Venceslai, martyris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Laurentii Ruiz et sociorum, martyrum",
      "rank": "optional_memorial"
    }
  ],
  "09-29": [
    {
      "title": "Ss. Michaelis, Gabrielis et Raphaelis, archangelorum",
      "rank": "feast"
    }
  ],
  "09-30": [
    {
      "title": "S. Hieronymi, presbyteri et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "10-01": [
    {
      "title": "S. Teresiæ a Iesu Infante, virginis et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "10-02": [
    {
      "title": "Ss. Angelorum custodum",
      "rank": "memorial"
    }
  ],
  "10-04": [
    {
      "title": "S. Francisci Assisiensis",
      "rank": "memorial"
    }
  ],
  "10-05": [
    {
      "title": "S. Faustinæ Kowalska, virginis",
      "rank": "optional_memorial"
    }
  ],
  "10-06": [
    {
      "title": "S. Brunonis, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "10-07": [
    {
      "title": "Beatæ Mariæ Virginis a Rosario",
      "rank": "memorial"
    }
  ],
  "10-09": [
    {
      "title": "S. Ioannis Henrici Newman, presbyteri et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    },
    {
      "title": "Ss. Dionysii, episcopi, et sociorum martyrum",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Ioannis Leonardi, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "10-11": [
    {
      "title": "S. Joannis XXIII, papæ",
      "rank": "optional_memorial"
    }
  ],
  "10-14": [
    {
      "title": "S. Callisti I, papæ et martyris",
      "rank": "optional_memorial"
    }
  ],
  "10-15": [
    {
      "title": "S. Teresiæ a Iesu, virginis et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "10-16": [
    {
      "title": "S. Margaritæ Mariæ Alacoque, virginis",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Hedvigis, religiosæ",
      "rank": "optional_memorial"
    }
  ],
  "10-17": [
    {
      "title": "S. Ignatii Antiocheni, episcopi et martyris",
      "rank": "memorial"
    }
  ],
  "10-18": [
    {
      "title": "S. Lucæ, evangelistæ",
      "rank": "feast"
    }
  ],
  "10-19": [
    {
      "title": "Ss. Ioannis de Brebeuf et Isaac Jogues, presbyterorum, et sociorum, martyrum",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Pauli a Cruce, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "10-22": [
    {
      "title": "S. Ioannis Pauli II, papæ",
      "rank": "optional_memorial"
    }
  ],
  "10-23": [
    {
      "title": "S. Ioannis de Capestrano, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "10-24": [
    {
      "title": "S. Antonii Mariæ Claret, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "10-28": [
    {
      "title": "Ss. Simonis et Iudæ, apostolorum",
      "rank": "feast"
    }
  ],
  "11-01": [
    {
      "title": "OMNIUM SANCTORUM",
      "rank": "solemnity"
    }
  ],
  "11-02": [
    {
      "title": "IN COMMEMORATIONE OMNIUM FIDELIUM DEFUNCTORUM",
      "rank": "commemoration_of_all_souls"
    }
  ],
  "11-03": [
    {
      "title": "S. Martini de Porres, religiosi",
      "rank": "optional_memorial"
    }
  ],
  "11-04": [
    {
      "title": "S. Caroli Borromeo, episcopi",
      "rank": "memorial"
    }
  ],
  "11-09": [
    {
      "title": "In dedicatione basilicæ Lateranensis",
      "rank": "feast",
      "lordFeast": true
    }
  ],
  "11-10": [
    {
      "title": "S. Leonis Magni, papæ et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "11-11": [
    {
      "title": "S. Martini, episcopi",
      "rank": "memorial"
    }
  ],
  "11-12": [
    {
      "title": "S. Iosaphat, episcopi et martyris",
      "rank": "memorial"
    }
  ],
  "11-15": [
    {
      "title": "S. Alberti Magni, episcopi et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "11-16": [
    {
      "title": "S. Margaritæ Scotiæ",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Gertrudis, virginis",
      "rank": "optional_memorial"
    }
  ],
  "11-17": [
    {
      "title": "S. Elisabeth Hungariæ",
      "rank": "memorial"
    }
  ],
  "11-18": [
    {
      "title": "In dedicatione basilicarum Ss. Petri et Pauli, apostolorum",
      "rank": "optional_memorial"
    }
  ],
  "11-21": [
    {
      "title": "In Præsentatione Beatæ Mariæ Virginis",
      "rank": "memorial"
    }
  ],
  "11-22": [
    {
      "title": "S. Cæciliæ, virginis et martyris",
      "rank": "memorial"
    }
  ],
  "11-23": [
    {
      "title": "S. Clementis I, papæ et martyris",
      "rank": "optional_memorial"
    },
    {
      "title": "S. Columbani, abbatis",
      "rank": "optional_memorial"
    }
  ],
  "11-24": [
    {
      "title": "Ss. Andreæ Dũng-Lạc, presbyteri, et sociorum, martyrum",
      "rank": "memorial"
    }
  ],
  "11-25": [
    {
      "title": "S. Catharinæ Alexandrinæ, virginis et martyris",
      "rank": "optional_memorial"
    }
  ],
  "11-30": [
    {
      "title": "S. Andreæ, apostoli",
      "rank": "feast"
    }
  ],
  "12-03": [
    {
      "title": "S. Francisci Xavier, presbyteri",
      "rank": "memorial"
    }
  ],
  "12-04": [
    {
      "title": "S. Ioannis Damasceni, presbyteri et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "12-06": [
    {
      "title": "S. Nicolai, episcopi",
      "rank": "optional_memorial"
    }
  ],
  "12-07": [
    {
      "title": "S. Ambrosii, episcopi et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "12-08": [
    {
      "title": "IN CONCEPTIONE IMMACULATA BEATÆ MARIÆ VIRGINIS",
      "rank": "solemnity"
    }
  ],
  "12-09": [
    {
      "title": "S. Ioannis Didaci Cuauhtlatoatzin",
      "rank": "optional_memorial"
    }
  ],
  "12-10": [
    {
      "title": "Beatæ Mariæ Virginis de Loreto",
      "rank": "optional_memorial"
    }
  ],
  "12-11": [
    {
      "title": "S. Damasi I, papæ",
      "rank": "optional_memorial"
    }
  ],
  "12-12": [
    {
      "title": "Beatæ Mariæ Virginis de Guadalupe",
      "rank": "optional_memorial"
    }
  ],
  "12-13": [
    {
      "title": "S. Luciæ, virginis et martyris",
      "rank": "memorial"
    }
  ],
  "12-14": [
    {
      "title": "S. Ioannis a Cruce, presbyteri et Ecclesiæ doctoris",
      "rank": "memorial"
    }
  ],
  "12-21": [
    {
      "title": "S. Petri Canisii, presbyteri et Ecclesiæ doctoris",
      "rank": "optional_memorial"
    }
  ],
  "12-23": [
    {
      "title": "S. Ioannis de Kęty, presbyteri",
      "rank": "optional_memorial"
    }
  ],
  "12-25": [
    {
      "title": "IN NATIVITATE DOMINI",
      "rank": "solemnity"
    }
  ],
  "12-26": [
    {
      "title": "S. Stephani, protomartyris",
      "rank": "feast"
    }
  ],
  "12-27": [
    {
      "title": "S. Ioannis, apostoli et evangelistæ",
      "rank": "feast"
    }
  ],
  "12-28": [
    {
      "title": "Ss. Innocentium, martyrum",
      "rank": "feast"
    }
  ],
  "12-29": [
    {
      "title": "S. Thomæ Becket, episcopi et martyris",
      "rank": "optional_memorial"
    }
  ],
  "12-31": [
    {
      "title": "S. Silvestri I, papæ",
      "rank": "optional_memorial"
    }
  ]
}
