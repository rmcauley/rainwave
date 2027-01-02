import unicodedata


def get_searchable_string(s: str) -> str:
    """
    Converts to lower case, without accents or punctuation: "Yoshi's Ōkami" -> "yoshis okami".

    The *_searchable columns in the database hold the output of this function, and searches are
    compared to them.  When changing it, also run src/tools/update_searchable_names.py.
    """
    # NFD splits accented letters into the letter and its accent, which isn't alphanumeric.
    return "".join(
        ch
        for ch in unicodedata.normalize("NFD", s.lower())
        if ch.isalnum() or ch == " "
    )
