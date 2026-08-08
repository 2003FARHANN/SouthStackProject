# SouthStack finetune v2

This build keeps the same core architecture and adds a safety fix for the Auto Debug pipeline.

## Fixed in this build

- Auto Debug no longer applies raw model prose directly into files.
- Auto Debug now strips common lead-in text such as `The corrected file contents are as follows:` before validation.
- Auto Debug validates generated code before overwriting the active file:
  - JavaScript / MJS: syntax checked with `new Function(...)`
  - Python: syntax checked through Pyodide `compile(...)`
- Python fixes that still contain JavaScript boolean operators like `&&` or `||` are rejected.
- If the model returns malformed or mixed-language output, the fix is refused and the original file is left unchanged.
- The auto-debug prompt was tightened so the model is explicitly told not to convert JavaScript into Python or Python into JavaScript and not to include prose in `fixed_code`.

## Why your error happened

Your logs showed the model returned explanatory text and mixed-language syntax, and the previous build accepted that as literal file contents. That corrupted `main.js`, and after renaming, the same corrupted content was run as Python.

## Current manual recovery for the broken example

For a Python leap-year function, the file should be:

```python
def is_leap_year(year):
    return (year % 4 == 0 and year % 100 != 0) or (year % 400 == 0)
```

