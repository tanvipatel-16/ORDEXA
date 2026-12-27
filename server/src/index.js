// Server entry point — starts Express on PORT.
require('dotenv').config();
const app = require('./app');
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`ORDEXA server listening on ${PORT}`));
