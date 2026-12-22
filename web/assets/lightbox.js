// Screenshot lightbox for product pages (web/apps/<slug>.html). Adapted from Scope's
// sales page (~/Code/Scope/Scope/public/home/lightbox.js), which keeps its own copy.
//
// Each screenshot is a <button type="button" class="glass shot"> around its <img>. A click
// opens the page's <dialog id="lightbox"> on data-full="<url>" if the button has one,
// otherwise on the image itself (screenshots are saved at 2x, so it is already full size).
// Esc (the dialog's own), the close button and a click on the backdrop close it, and focus
// goes back to the screenshot that opened it. Load with defer.
//
// It also copies each screenshot's width attribute (its 1x width) to --w1x on its button,
// so product.css can stop small shots growing past their real size on phones. CSS can't
// read the attribute itself in every browser.
(function () {
  var shots = document.querySelectorAll('button.shot')
  for (var i = 0; i < shots.length; i++) {
    var w = shots[i].querySelector('img[width]')
    if (w) shots[i].style.setProperty('--w1x', w.getAttribute('width') + 'px')
  }

  var dialog = document.getElementById('lightbox')
  if (!dialog || typeof dialog.showModal !== 'function') return
  var img = dialog.querySelector('img')
  var opener = null

  document.addEventListener('click', function (e) {
    var shot = e.target.closest && e.target.closest('button.shot')
    if (!shot) return
    var thumb = shot.querySelector('img')
    var src = shot.getAttribute('data-full') || (thumb && (thumb.currentSrc || thumb.src))
    if (!src) return
    opener = shot
    img.src = src
    img.alt = thumb ? thumb.alt : ''
    dialog.showModal()
  })

  dialog.querySelector('.lb-close').addEventListener('click', function () {
    dialog.close()
  })
  // A click on the dialog itself (not the image or the button) is the backdrop.
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) dialog.close()
  })
  dialog.addEventListener('close', function () {
    img.removeAttribute('src')
    if (opener) opener.focus()
    opener = null
  })
})()
