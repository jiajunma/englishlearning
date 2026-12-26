# Wordwell source library

The word inventory combines [Dolch words and nouns](https://sightwords.com/sight-words/dolch/) and [Fry groups](https://sightwords.com/sight-words/fry/). Fry100 means the first group of 100, Fry200 the next 100, etc. These are working lists for course design, not an official Singapore syllabus.

The candidate passages are short extracts from classic literary texts. They are raw research material. Filter for suitability, complete meaning, pronunciation and sense before classroom use. Some are fragments, historical language or mature themes. The app does not serve the candidate file as exercises.

See sources.json for authors, titles, edition links and SHA-256 hashes. To reproduce the index, save each plain UTF-8 text from https://www.gutenberg.org/cache/epub/NUMBER/pgNUMBER.txt as NUMBER in a separate directory, then run `python3 corpus/scan.py DIRECTORY`. Check hashes before comparing results. Offsets count Unicode characters after removing BOM and carriage returns. Scanner folds whitespace and trims outer dialogue marks and emphasis markup. Some poetry entries are individual lines. Recheck the original edition for context.
