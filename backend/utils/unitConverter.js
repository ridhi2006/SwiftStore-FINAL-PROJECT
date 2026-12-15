const { fail, integer } = require('./validation');
function toUnits(quantity, unitsPerPack) {
  if (!integer(quantity) || !integer(unitsPerPack) || !integer(quantity * unitsPerPack)) fail('Enter valid whole received quantities and units per pack (maximum 1,000,000).');
  return quantity * unitsPerPack;
}
module.exports = { toUnits };
