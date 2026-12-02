struct EntryPointParams_std140_0
{
    @align(16) direction_0 : vec2<f32>,
    @align(8) origin_0 : vec2<f32>,
    @align(16) extent_0 : vec2<f32>,
    @align(8) scale_0 : i32,
    @align(4) inputLeft_0 : i32,
    @align(16) inputWidth_0 : i32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_rows_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn quantized_fraction_0( fraction_0 : f32) -> f32
{
    return floor(fraction_0 * 256.0f + 0.5f) / 256.0f;
}

fn row_sample_0( rows_0 : texture_2d<f32>,  row_0 : i32,  p_0 : f32,  left_0 : i32,  width_0 : i32) -> vec4<f32>
{
    var f_0 : f32 = p_0 - 0.5f - f32(left_0);
    var i0_0 : i32 = i32(floor(f_0));
    var fraction_1 : f32 = quantized_fraction_0(f_0 - f32(i0_0));
    var _S1 : i32 = width_0 - i32(1);
    var _S2 : vec3<i32> = vec3<i32>(clamp(i0_0, i32(0), _S1), row_0, i32(0));
    var first_0 : vec4<f32> = (textureLoad((rows_0), ((_S2)).xy, ((_S2)).z));
    var _S3 : vec4<f32>;
    if(fraction_1 == 0.0f)
    {
        _S3 = first_0;
    }
    else
    {
        var _S4 : vec3<i32> = vec3<i32>(clamp(i0_0 + i32(1), i32(0), _S1), row_0, i32(0));
        _S3 = mix(first_0, (textureLoad((rows_0), ((_S4)).xy, ((_S4)).z)), vec4<f32>(fraction_1));
    }
    return _S3;
}

fn upsampled_0( rows_1 : texture_2d<f32>,  row_1 : i32,  column_0 : i32,  scale_1 : i32,  left_1 : i32,  width_1 : i32) -> vec4<f32>
{
    if(scale_1 == i32(1))
    {
        var _S5 : vec3<i32> = vec3<i32>(column_0 - left_1, row_1, i32(0));
        return (textureLoad((rows_1), ((_S5)).xy, ((_S5)).z));
    }
    var d_0 : f32 = (f32(column_0) + 0.5f) / f32(scale_1) - 0.5f;
    var c_0 : f32 = floor(d_0);
    var x_0 : f32 = c_0 - d_0 + 1.0f;
    var X_0 : f32 = d_0 - c_0;
    var _S6 : f32 = 0.5f * x_0;
    var _S7 : f32 = _S6 * x_0;
    var w1_0 : f32 = - x_0 * x_0 * x_0 / 3.0f + _S7 + _S6 + 0.1666666716337204f;
    var w2_0 : f32 = 1.0f - w1_0;
    return vec4<f32>(w1_0) * row_sample_0(rows_1, row_1, (-0.5f * x_0 * x_0 * x_0 + _S7 + _S6 + 0.1666666716337204f) / w1_0 + c_0 - 0.5f, left_1, width_1) + vec4<f32>(w2_0) * row_sample_0(rows_1, row_1, X_0 * X_0 * X_0 / 6.0f / w2_0 + c_0 + 1.5f, left_1, width_1);
}

fn unpremultiplied_0( color_0 : vec4<f32>) -> vec3<f32>
{
    var _S8 : f32 = color_0.w;
    var _S9 : vec3<f32>;
    if(_S8 > 0.0f)
    {
        _S9 = color_0.xyz / vec3<f32>(_S8);
    }
    else
    {
        _S9 = vec3<f32>(0.0f);
    }
    return _S9;
}

fn linear_to_srgb_0( linear_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_0 : vec3<f32> = abs(linear_0);
    return vec3<f32>((vec3<i32>(sign((linear_0))))) * select(vec3<f32>(1.0549999475479126f) * pow(magnitude_0, vec3<f32>(0.4166666567325592f)) - vec3<f32>(0.05499999970197678f), magnitude_0 * vec3<f32>(12.92000007629394531f), magnitude_0 <= vec3<f32>(0.00313080009073019f));
}

fn premultiplied_linear_to_srgb_0( linear_1 : vec4<f32>) -> vec4<f32>
{
    var _S10 : f32 = linear_1.w;
    return vec4<f32>(vec3<f32>(_S10) * linear_to_srgb_0(unpremultiplied_0(linear_1)), _S10);
}

@compute
@workgroup_size(16, 16, 1)
fn upsample_rotate_back(@builtin(global_invocation_id) gid_0 : vec3<u32>)
{
    var gid_1 : vec2<u32> = gid_0.xy;
    var w_0 : u32;
    var h_0 : u32;
    {var dim = textureDimensions((entryPointParams_output_0));((w_0)) = dim.x;((h_0)) = dim.y;};
    var _S11 : u32 = gid_1.x;
    var _S12 : bool;
    if(_S11 >= w_0)
    {
        _S12 = true;
    }
    else
    {
        _S12 = (gid_1.y) >= h_0;
    }
    if(_S12)
    {
        return;
    }
    var _S13 : f32 = f32(_S11) + 0.5f;
    var _S14 : f32 = f32(h_0) - f32(gid_1.y) - 0.5f;
    var f_1 : vec2<f32> = vec2<f32>(entryPointParams_0.direction_0.x * _S13 + entryPointParams_0.direction_0.y * _S14, - entryPointParams_0.direction_0.y * _S13 + entryPointParams_0.direction_0.x * _S14) - vec2<f32>(0.5f) - entryPointParams_0.origin_0;
    var _S15 : vec2<i32> = vec2<i32>(floor(f_1));
    var _S16 : vec2<i32> = vec2<i32>(i32(1));
    var last_0 : vec2<i32> = vec2<i32>(entryPointParams_0.extent_0) - _S16;
    var _S17 : vec2<i32> = vec2<i32>(i32(0));
    var low_0 : vec2<i32> = clamp(_S15, _S17, last_0);
    var high_0 : vec2<i32> = clamp(_S15 + _S16, _S17, last_0);
    var left_2 : i32 = i32(entryPointParams_0.origin_0.x);
    var _S18 : i32 = low_0.y;
    var _S19 : i32 = left_2 + low_0.x;
    var _S20 : i32 = left_2 + high_0.x;
    var _S21 : vec4<f32> = vec4<f32>(quantized_fraction_0(f_1.x - f32(_S15.x)));
    var _S22 : i32 = high_0.y;
    textureStore((entryPointParams_output_0), (gid_1), (premultiplied_linear_to_srgb_0(mix(mix(upsampled_0(entryPointParams_rows_0, _S18, _S19, entryPointParams_0.scale_0, entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0), upsampled_0(entryPointParams_rows_0, _S18, _S20, entryPointParams_0.scale_0, entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0), _S21), mix(upsampled_0(entryPointParams_rows_0, _S22, _S19, entryPointParams_0.scale_0, entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0), upsampled_0(entryPointParams_rows_0, _S22, _S20, entryPointParams_0.scale_0, entryPointParams_0.inputLeft_0, entryPointParams_0.inputWidth_0), _S21), vec4<f32>(quantized_fraction_0(f_1.y - f32(_S15.y)))))));
    return;
}

