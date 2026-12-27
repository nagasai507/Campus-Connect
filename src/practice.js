'use strict';
// Original practice questions. Answers are held on the server, not sent before grading.
const questions=[
 {id:'q1',category:'Aptitude',question:'A student scores 36 out of 45. What percentage did they score?',options:['70%','75%','80%','85%'],correct:2,explanation:'36 ÷ 45 × 100 = 80%.'},
 {id:'q2',category:'Aptitude',question:'If 5 identical machines complete a task in 12 hours, how long do 10 machines take?',options:['3 hours','6 hours','10 hours','24 hours'],correct:1,explanation:'Doubling equal parallel capacity halves completion time.'},
 {id:'q3',category:'Logical reasoning',question:'Complete the sequence: 3, 6, 12, 24, …',options:['27','36','42','48'],correct:3,explanation:'Every term is twice the preceding term.'},
 {id:'q4',category:'Programming',question:'Which data structure supports FIFO processing?',options:['Stack','Queue','Binary tree','Set'],correct:1,explanation:'A queue removes items in the order they entered.'},
 {id:'q5',category:'Programming',question:'What is the worst-case time complexity of binary search in a sorted array?',options:['O(1)','O(n)','O(log n)','O(n²)'],correct:2,explanation:'Each comparison halves the remaining search space.'},
 {id:'q6',category:'SQL',question:'Which SQL clause groups rows before aggregate functions such as COUNT?',options:['ORDER BY','GROUP BY','WHERE','LIMIT'],correct:1,explanation:'GROUP BY forms groups so aggregate functions work per group.'},
 {id:'q7',category:'Security',question:'What is the safest way to store account passwords?',options:['Plain text','Reversible base64','Salted adaptive password hashes','Browser localStorage'],correct:2,explanation:'Use bcrypt, scrypt or Argon2, with a salt and suitable work factor.'},
 {id:'q8',category:'Web',question:'Which status code means authentication is required?',options:['200','401','404','500'],correct:1,explanation:'HTTP 401 signals missing or invalid authentication.'}
];
const prompts=[
 {title:'Code challenge: count frequencies',question:'Write a function that returns how often each word occurs in a list. Consider an empty list and repeated words.',guidance:'Use a map or dictionary and increment the count for each word; O(n) expected time. Run your implementation in your local editor.'},
 {title:'Technical interview: REST API',question:'Explain how a frontend calls a backend API and what a 403 response means.',guidance:'Discuss HTTP methods, request/response, authentication and authorization. 403 means access is forbidden even if the server understood the request.'},
 {title:'HR interview: project ownership',question:'Describe a project where you solved a difficult problem. What did you personally do?',guidance:'Use Situation, Task, Action, Result. Describe a concrete contribution and verified outcome.'}
];
function publicQuestions(){return questions.map(({correct,explanation,...q})=>q);}
function grade(answers){return questions.map(q=>({id:q.id,correct:answers[q.id]===q.correct,answer:q.options[q.correct],explanation:q.explanation}));}
module.exports={publicQuestions,grade,prompts};
