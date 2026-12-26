# Wordwell source library

The word inventory combines [Dolch words and nouns](https://sightwords.com/sight-words/dolch/) and [Fry groups](https://sightwords.com/sight-words/fry/). Fry100 means the first group of 100, Fry200 the next 100, etc. These are working lists for course design, not an official Singapore syllabus.

The candidate passages are short extracts from classic literary texts. They are raw research material. Filter for suitability, complete meaning, pronunciation and sense before classroom use. Some are fragments, historical language or mature themes. The app does not serve the candidate file as exercises.

See sources.json for authors, titles, edition links and SHA-256 hashes. To reproduce the index, save each plain UTF-8 text from https://www.gutenberg.org/cache/epub/NUMBER/pgNUMBER.txt as NUMBER in a separate directory, then run `python3 corpus/scan.py DIRECTORY`. Check hashes before comparing results. Offsets count Unicode characters after removing BOM and carriage returns. Scanner folds whitespace and trims outer dialogue marks and emphasis markup. Some poetry entries are individual lines. Recheck the original edition for context.

## Units 3–5

The 628 additional entries in `extension.tsv` are hand-selected passages and short excerpts in course order (210, 210, 208). They are independent of the original candidate scan. Their offsets start at the first character of the quoted text. Each is a contiguous excerpt after whitespace folding. The source manifest covers both sets. Some technical words use classic essays, travel writing or popular science. Original spelling is retained, with common alternatives accepted in the exercises.

To verify the new extracts against local copies of the specified editions, run `python3 corpus/verify.py DIRECTORY`. Run `node test.cjs` for the full offline course and progress checks.

## Unit 6

The 240 reading words include question language, feelings and decisions, story words, nature and everyday situations. Related forms are taught in the sense used in the study materials where a suitable example was available. The reference text for each word is a separate published passage, recorded in `reading.tsv` with character offsets. Some science, language and sports terms use short excerpts from explanatory prose, including nature writing and historical guides. Run the same verification script for both extension files. The original worksheets and answer sheets are not included.
