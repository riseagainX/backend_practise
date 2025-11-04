const User = require('./models/user'); 
async function createUser() {
  const user1 = await User.create({
    name: 'Gaurav',
    email: 'gaurav@example.com'
  });
const user2=  await User.create({
    name:'Ajay',
    email:'ajay@gmail.com'
  });
  const user3=await User.create({
    name: "Ravi",
    email:"ravi@gmail.com"
  });
}

// createUser();


async function getUsers() {
  const users = await User.findAll();
  console.log(users.map(u => u.toJSON()));
}

// getUsers();


async function getOneUser(id)
{
  const user=await User.findByPk(id);

  console.log("find by primary key",user.toJSON());
}

getOneUser(1);

async function updateUser(id)
{
  const user = await User.findByPk(id);
  if(!user)
  {
    console.log("user not Found");
  }
  user.name='Rohit';
  await user.save();
  console.log("updated user - >", user.toJSON());
}

// updateUser(1);

async function deleteUser(id)
{
  const user = await User.findByPk(id)
   if(!user)
  {
    console.log("user not Found");
  }
 await  user.destroy();
  console.log("User Deleted Successfully");
}

// deleteUser(2);
