// Renders the page-specific content template first, then wraps the resulting
// HTML in views/layout.ejs (head/nav/footer + shared scripts). Shared between
// routes/pages.js and routes/auth.js (auth re-renders login/register with errors).
function renderPage(res, next, page, locals) {
    res.render(page, locals, (err, html) => {
        if (err) return next(err);
        res.render('layout', {...locals, page, body: html});
    });
}

module.exports = renderPage;
