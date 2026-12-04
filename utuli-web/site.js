// Formularz jest wersją pokazową: dane nie są nigdzie wysyłane.
document.querySelectorAll('form').forEach(function(f){
  var s=document.createElement('p');s.className='form-status';s.setAttribute('role','status');f.appendChild(s);
  f.addEventListener('submit',function(e){
    e.preventDefault();
    s.textContent='Dziękujemy! To wersja pokazowa: formularz nie wysyła jeszcze danych.';
    f.reset();
  });
});
