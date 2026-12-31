# Writing guide for a strong research paper

Rules in our own words. Sources were opened on 2026-12-31. Where a source was only seen as a search excerpt or a secondary summary, that is said.

## Story and structure

1. **One central contribution.** A reader should still be able to state it a year later. Put it in the title. Several contributions make each one less convincing. [Mensh and Kording, Rules 1 and 9: https://pmc.ncbi.nlm.nih.gov/articles/PMC5619685/]
2. **Context, content, conclusion.** Use this at paper scale and paragraph scale. The first sentence sets context, the body holds the new material, the last sentence gives the takeaway. Do not narrate what you did in time order. [Mensh and Kording, Rule 3, same URL]
3. **Abstract is a complete short story.** It covers problem, approach, main result and why it matters. Write it last. A talk by Whitesides on the same point says the first 2-3 sentences must hook the reader. [Mensh and Kording, Rule 5, same URL. Whitesides talk summary, secondary: https://communities.springernature.com/posts/the-sceptical-chymist-acs-writing-tips-from-whitesides]
4. **Introduction has five parts.** Answer: what is the problem, why it matters, why it is hard, why earlier work fails, and what your approach and limits are. End with a bulleted "Summary of Contributions" that points to sections. Referees often decide on acceptance from the introduction. [Widom: https://cs.stanford.edu/people/widom/paper-writing.html]
5. **Show the key contribution early.** Widom wants a clear new technical contribution by the end of page 3. Place tables and figures at the top of a page, on the page of their first mention or the next one. [Widom, Mechanics, same URL]
6. **Results are a sequence of statements.** Each statement is backed by a figure or table and links to the central claim. State the main result first and briefly. Leave out the history of the work. [Mensh and Kording, Rule 7, PMC URL above. Whitesides summary, Springer URL above]
7. **Discussion covers limits and relevance.** Say how the gap was filled, what the interpretation cannot show, and why the field should care. [Mensh and Kording, Rule 8, PMC URL above]
8. **Conclusion adds, not repeats.** Compare with prior results, state significance, benefits and limits. Do not restate the abstract. [Whitesides summary, Springer URL above]
9. **Appendices hold only extras.** Nothing needed to understand the contributions goes there. [Widom, Appendices, Widom URL above]
10. **Writing hygiene.** Avoid "for various reasons" without naming them. Avoid "this" or "it" without a clear referent. Use italics for definitions, not emphasis. [Widom, Style, Widom URL above]
11. **Credit others.** Citing prior work does not reduce your credit. [Peyton Jones, "How to write a great research paper" talk. Page opened: https://www.microsoft.com/en-us/research/video/how-to-write-a-great-research-paper/ . Slide points were taken from a search excerpt of the slides, not a fully opened copy.]

## Evidence (speech and ML venues)

12. **Each claim needs a test that could fail, at a useful sample size.** One sentence is an example, not evidence. Report counts, means, spread and confidence intervals. [NeurIPS checklist, item 7 on statistical significance and error bars: https://neurips.cc/public/guides/PaperChecklist]
13. **Speech synthesis papers need a listening test.** Report: number of listeners, samples per system, ratings per sample, statistical test, the exact question, and the scale range and steps. Skipping one needs a stated reason, such as no native listeners available. Use non-parametric tests for MOS (Wilcoxon signed-rank or Mann-Whitney U). Do not compare MOS values across papers. Run competitors in your own test. [Cooper, Le Maguer, Klabbers, Yamagishi, "Good practices for evaluation of synthesized speech": https://arxiv.org/html/2503.03250v2]
14. **Automatic quality predictors need justification.** Name the model, say why you chose it, and say what it cannot show. Same source as rule 13.
15. **Reproducibility.** Say how a reader can reproduce each result: code, data, model access, exact steps. Release or describe the artifact. [NeurIPS checklist, item 4, same URL]
16. **Responsible-research section.** Cover limitations and potential risks, including misuse. Cite the creators of every asset, state its licence and whether your use fits its intended use. For human participants, state consent, ethics approval and annotator demographics. [ACL Responsible NLP checklist, items A1, A2, B1 to B3, D3 to D5: https://aclrollingreview.org/responsibleNLPresearch/ . NeurIPS items 9 to 12 and 16 cover ethics, broader impact, safeguards, licences and LLM use, same NeurIPS URL]

## AI use, format and reuse (IEEE)

17. **Disclose AI-generated content.** Text, figures, images and code produced by AI must be disclosed in the acknowledgments. Name the system, flag the affected sections, and say briefly how much it contributed. Using AI for grammar and editing is common and generally outside the rule, but disclosure is recommended. [IEEE Author Guidelines for AI-Generated Text, April 2024: https://open.ieee.org/author-guidelines-for-artificial-intelligence-ai-generated-text/ . Some IEEE societies are stricter. A search excerpt says the Signal Processing Society bars any section written wholly by an LLM. That page was not opened.]
18. **Use the venue template and remove its guidance text.** IEEE offers US Letter and A4 Word and LaTeX templates. Papers that keep the template guidance text may not be published. [IEEE CAI 2025 template page: https://cai.ieee.org/2025/manuscript-templates-for-conference-proceedings/ . This is an example conference page. Use the template of the venue you target.]
19. **Reusing your own published text needs care.** IEEE requires permission for third-party reuse of its published material, and a citation plus copyright line for reuse in a thesis. [IEEE Author Center, Avoid Infringement upon IEEE Copyright: https://journals.ieeeauthorcenter.ieee.org/choose-a-publishing-agreement/avoid-infringement-upon-ieee-copyright/]

## Plagiarism: UGC Regulations 2018 (India)

Read from a secondary summary (iPleaders). The official UGC PDF did not render in the browser, so check the notified text before relying on these numbers.

20. **Similarity bands.** Up to 10% is excluded. 10 to 40% is Level 1. 40 to 60% is Level 2. Above 60% is Level 3. [iPleaders, UGC Rules Regarding Plagiarism: https://blog.ipleaders.in/ugc-rules-regarding-plagiarism/]
21. **Zero tolerance in core sections.** Any plagiarism is not tolerated in the hypothesis, recommendations, abstract, summary, conclusion, results and observations. Plagiarism is tolerated elsewhere up to the bands above. [iPleaders, same URL]
22. **Exemptions.** Properly attributed or permitted quotes, references, table of contents, preface, acknowledgements, bibliography, minor similar content, standard equations and symbols, laws and generic terms. [iPleaders, same URL]
23. **AI text.** The sources read do not say how AI-generated text is treated under these regulations. Treat it as unresolved. The UGC regulations bind higher-education institutions, so confirm with the college whether and how they apply to this diploma project.
