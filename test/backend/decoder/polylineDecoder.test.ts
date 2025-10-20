import { assert, expect } from 'chai';
import 'mocha';
import { polylineDecodeNext } from '../../../src/backend/pathing/polylineDecoder.js';

const TOLERANCE = 0.001;

describe( 'polylineDecoder', () => {
  describe( 'polylineDecodeNext', () => {
    const polyline = "kvskH|r_nV@sFAg@?oB@_C?e@@gB@a@?kH@_BIa@@W?c@AyE?cC@u@A}B?uD?m@AiA?q@J[AgH?iB?c@?k@?o@?_@?{@?oA@G?gAAwC@o@?}@?o@?S?Q?A@S?s@?G@[?w@?S?S?m@?mB?kA?a@?c@?g@Ai@?c@AcA?_@?G?Y?aB?i@?K?oB?o@?sBCeF@y@?]?wH?W?u@";
    it( 'sample from Google website', () => {
        const sample = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
        let result = polylineDecodeNext( sample, 0 );
        expect( result.coordinates.latitude ).to.be.closeTo( 38.5, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( -120.2, TOLERANCE );
        expect( result.nextIndex ).to.eq( 10 );

        result = polylineDecodeNext( sample, result.nextIndex );
        expect( result.coordinates.latitude ).to.be.closeTo( 2.2, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( -0.75, TOLERANCE );
        expect( result.nextIndex ).to.eq( 18 );

        result = polylineDecodeNext( sample, result.nextIndex );
        expect( result.coordinates.latitude ).to.be.closeTo( 2.552, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( -5.503, TOLERANCE );
        expect( result.nextIndex ).to.eq( 27 );

        assert.throws(() => { polylineDecodeNext( sample, result.nextIndex ) });
    });

    it( 'personal polyline', () => {
        let result = polylineDecodeNext( polyline, 0 );
        expect( result.coordinates.latitude ).to.be.closeTo( 49.25814, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( -123.04703, TOLERANCE );
        expect( result.nextIndex ).to.eq( 10 );

        result = polylineDecodeNext( polyline, result.nextIndex );
        expect( result.coordinates.latitude ).to.be.closeTo( -0.00001, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( 0.00122, TOLERANCE );
        expect( result.nextIndex ).to.eq( 13 );
        
        result = polylineDecodeNext( polyline, result.nextIndex );
        expect( result.coordinates.latitude ).to.be.closeTo( 0.00001, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( 0.00020, TOLERANCE );
        expect( result.nextIndex ).to.eq( 16 );

        result = polylineDecodeNext( polyline, result.nextIndex );
        expect( result.coordinates.latitude ).to.be.closeTo( 0, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( 0.00056, TOLERANCE );
        expect( result.nextIndex ).to.eq( 19 );

        result = polylineDecodeNext( polyline, result.nextIndex );
        expect( result.coordinates.latitude ).to.be.closeTo( -0.00001, TOLERANCE );
        expect( result.coordinates.longitude ).to.be.closeTo( 0.00064, TOLERANCE );
        expect( result.nextIndex ).to.eq( 22 );
    });

    it( 'throws error if polyline decoder goes out of range', () => {
        assert.throws(() => { polylineDecodeNext( polyline, 199 ) });

        
    });
  });
});