document.querySelectorAll('[data-jak-picker]').forEach(function(group){
  var buttons=Array.from(group.querySelectorAll('[aria-controls]'));
  function select(button){buttons.forEach(function(b){var on=b===button;b.setAttribute('aria-pressed',String(on));document.getElementById(b.getAttribute('aria-controls')).hidden=!on;});}
  buttons.forEach(function(b){b.addEventListener('click',function(){select(b);});});
  if(buttons.length)select(buttons[0]);
});
(function(){
  var quiz=document.getElementById('jak-quiz'),status=document.getElementById('jak-quiz-score');
  if(!quiz)return;
  var groups=Array.from(quiz.querySelectorAll('fieldset'));
  var check=document.getElementById('jak-check'),reset=document.getElementById('jak-reset');
  check.hidden=false;reset.hidden=false;
  quiz.addEventListener('submit',function(e){
    e.preventDefault();
    var score=0,answered=0;
    groups.forEach(function(group){
      var choice=group.querySelector('input:checked'),feedback=group.querySelector('.jak-answer'),badge=group.querySelector('.jak-result');
      if(!choice){feedback.hidden=true;return;}
      answered++;
      var correct=choice.hasAttribute('data-correct');if(correct)score++;
      badge.textContent=correct?'Correct. ':'Not quite. ';feedback.hidden=false;
    });
    status.textContent=score+' of '+groups.length+' correct; '+answered+' answered.';
  });
  quiz.addEventListener('reset',function(){groups.forEach(function(g){g.querySelector('.jak-answer').hidden=true;});status.textContent='Answers reset.';});
})();