struct EntryPointParams_std140_0
{
    @align(16) center_0 : f32,
    @align(16) weights_0 : array<vec4<f32>, i32(2)>,
    @align(16) offsets_0 : array<vec4<f32>, i32(2)>,
    @align(16) pairs_0 : i32,
    @align(4) outputLeft_0 : i32,
    @align(8) inputLeft_0 : i32,
    @align(4) inputWidth_0 : i32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_rows_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn row_within_0( gid_0 : vec2<u32>,  rows_0 : texture_2d<f32>) -> i32
{
    var w_0 : u32;
    var h_0 : u32;
    {var dim = textureDimensions((rows_0));((w_0)) = dim.x;((h_0)) = dim.y;};
    return min(i32(gid_0.y), i32(h_0) - i32(1));
}

fn quantized_fraction_0( fraction_0 : f32) -> f32
{
    return floor(fraction_0 * 256.0f + 0.5f) / 256.0f;
}

fn row_sample_0( rows_1 : texture_2d<f32>,  row_0 : i32,  p_0 : f32,  left_0 : i32,  width_0 : i32) -> vec4<f32>
{
    var f_0 : f32 = p_0 - 0.5f - f32(left_0);
    var i0_0 : i32 = i32(floor(f_0));
    var fraction_1 : f32 = quantized_fraction_0(f_0 - f32(i0_0));
    var _S1 : i32 = width_0 - i32(1);
    var _S2 : vec3<i32> = vec3<i32>(clamp(i0_0, i32(0), _S1), row_0, i32(0));
    var first_0 : vec4<f32> = (textureLoad((rows_1), ((_S2)).xy, ((_S2)).z));
    var _S3 : vec4<f32>;
    if(fraction_1 == 0.0f)
    {
        _S3 = first_0;
    }
    else
    {
        var _S4 : vec3<i32> = vec3<i32>(clamp(i0_0 + i32(1), i32(0), _S1), row_0, i32(0));
        _S3 = mix(first_0, (textureLoad((rows_1), ((_S4)).xy, ((_S4)).z)), vec4<f32>(fraction_1));
    }
    return _S3;
}

fn is_outside_texture_0( _S5 : vec2<u32>) -> bool
{
    var w_1 : u32;
    var h_1 : u32;
    {var dim = textureDimensions((entryPointParams_output_0));((w_1)) = dim.x;((h_1)) = dim.y;};
    var _S6 : bool;
    if((_S5.x) >= w_1)
    {
        _S6 = true;
    }
    else
    {
        _S6 = (_S5.y) >= h_1;
    }
    return _S6;
}

@compute
@workgroup_size(16, 16, 1)
fn narrow(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2))
    {
        return;
    }
    var row_1 : i32 = row_within_0(gid_2, entryPointParams_rows_0);
    var p_1 : f32 = f32(entryPointParams_0.outputLeft_0 + i32(gid_2.x)) + 0.5f;
    var sum_0 : vec4<f32>;
    if((entryPointParams_0.center_0) == 0.0f)
    {
        sum_0 = vec4<f32>(0.0f);
    }
    else
    {
        sum_0 = vec4<f32>(entryPointParams_0.center_0) * row_sample_0(entryPointParams_rows_0, row_1, p_1, entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0);
    }
    var j_0 : i32 = i32(0);
    for(;;)
    {
        if(j_0 < (entryPointParams_0.pairs_0))
        {
        }
        else
        {
            break;
        }
        var _S7 : i32 = j_0 % i32(4);
        var sum_1 : vec4<f32> = sum_0 + vec4<f32>(entryPointParams_0.weights_0[j_0 / i32(4)][_S7]) * (row_sample_0(entryPointParams_rows_0, row_1, p_1 - entryPointParams_0.offsets_0[j_0 / i32(4)][_S7], entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0) + row_sample_0(entryPointParams_rows_0, row_1, p_1 + entryPointParams_0.offsets_0[j_0 / i32(4)][_S7], entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0));
        j_0 = j_0 + i32(1);
        sum_0 = sum_1;
    }
    textureStore((entryPointParams_output_0), (gid_2), (sum_0));
    return;
}

